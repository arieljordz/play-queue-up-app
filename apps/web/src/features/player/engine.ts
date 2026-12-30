// Drives one YouTube player through the queue. It decides when to load, start,
// restart and skip. It knows nothing about the page or the server, so it can be
// tested without YouTube.
import type { PlayerProgress, QueueItem } from "@pqu/shared";

/** The part of YouTube's player that is used here. */
export type YouTubePlayer = {
  loadVideoById(video: { videoId: string; startSeconds?: number }): void;
  cueVideoById(video: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  getDuration(): number;
};

/** What the room wants to be playing. */
export type Wanted = {
  item: QueueItem | undefined;
  next: QueueItem | undefined;
  isPaused: boolean;
  isRepeat: boolean;
  volume: number;
  isMuted: boolean;
};

export type EngineStatus = {
  playing: boolean;
  /** It should be playing, but the browser does not let it start. */
  blocked: boolean;
  /** It gave up. */
  problem: string | null;
};

export type EngineEvents = {
  /** The video finished. The next one is already loading. */
  onEnded: (queueId: string) => void;
  /** The video cannot be played here. The next one is already loading. */
  onFailed: (queueId: string, video: { id: string; isFinal: boolean }) => void;
  /** Someone used YouTube's own controls (P7). */
  onUserPaused: (isPaused: boolean) => void;
  /** The progress changed other than by time passing. */
  onProgress: (progress: PlayerProgress) => void;
  onStatus: (status: EngineStatus) => void;
};

export type EngineSurroundings = {
  /** Someone is looking at the page and last clicked inside the player. */
  isUserInPlayer: () => boolean;
  isOnline: () => boolean;
};

const UNSTARTED = -1;
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
const CUED = 5;

const TICK_MS = 1000;
/** Not playing for this long, although it should: start it again. */
const IDLE_MS = 2500;
/** After this, the person is asked to press play. */
const BLOCKED_MS = 6000;
/** Loading for this long: load the video again. */
const STUCK_MS = 30_000;
/** A pause that is over sooner is part of seeking, or of the video ending. */
const SETTLE_MS = 400;
/** What the player does this soon after a command is not the person's doing. */
const ECHO_MS = 1500;
/** How far the progress may be off before it is reported again. */
const DRIFT_S = 1.5;
const MAX_FAILURES = 5;

export class PlayerEngine {
  private loaded: QueueItem | null = null;
  /** The loaded video has been playing. Until then, its events may be the last one's. */
  private started = false;
  private startAt = 0;
  private idleSince = Date.now();
  private bufferingSince: number | null = null;
  private commandAt = 0;
  private retried = false;
  private failures = 0;
  private problem: string | null = null;
  private reported: (PlayerProgress & { at: number }) | null = null;
  private status: EngineStatus = { playing: false, blocked: false, problem: null };
  private settling: ReturnType<typeof setTimeout> | undefined;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(
    private readonly player: YouTubePlayer,
    private wanted: Wanted,
    /** What the player was created with, if anything. */
    initial: { item: QueueItem; startAt: number } | null,
    private readonly around: EngineSurroundings,
    private readonly events: EngineEvents,
  ) {
    if (initial) {
      this.loaded = initial.item;
      this.startAt = initial.startAt;
    }
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  /** Call once, when the engine can receive events. The video may already be playing. */
  begin() {
    this.applyVolume();
    if (this.player.getPlayerState() === PLAYING) this.onState(PLAYING);
    else if (this.shouldPlay()) this.start();
    this.follow(this.wanted);
  }

  destroy() {
    clearInterval(this.timer);
    clearTimeout(this.settling);
  }

  /** The room changed: plays what it wants now. */
  follow(wanted: Wanted) {
    const before = this.wanted;
    this.wanted = wanted;
    if (wanted.volume !== before.volume || wanted.isMuted !== before.isMuted) this.applyVolume();

    if (!wanted.item) {
      if (this.loaded) this.command(() => this.player.stopVideo());
      this.loaded = null;
      this.started = false;
      this.problem = null;
    } else if (wanted.item.queueId !== this.loaded?.queueId) {
      this.problem = null;
      this.load(wanted.item);
    } else if (wanted.isPaused !== before.isPaused) {
      if (wanted.isPaused) this.command(() => this.player.pauseVideo());
      else this.start();
    }
    this.report();
  }

  /** Starts the player if it should be playing. Best called while handling a tap. */
  nudge() {
    if (this.shouldPlay() && !this.isRunning()) this.start();
  }

  /** Someone moved the video, on any device (Q16). */
  seek(queueId: string, position: number) {
    // It may have ended or been skipped meanwhile.
    if (!this.loaded || this.loaded.queueId !== queueId) return;
    // Before it has started, moving it would also start it in a paused room.
    if (this.started) this.command(() => this.player.seekTo(position, true));
    else this.load(this.loaded, position);
    this.report();
  }

  progress(): PlayerProgress | null {
    if (!this.loaded) return null;
    return {
      queueId: this.loaded.queueId,
      position: Math.max(0, this.started ? this.player.getCurrentTime() : this.startAt),
      playing: this.isRunning() && !this.wanted.isPaused,
    };
  }

  /** YouTube's onStateChange. */
  onState(state: number) {
    if (state === PLAYING) {
      if (this.loaded) this.started = true;
      this.failures = 0;
      this.retried = false;
    }
    // YouTube puts back its own volume when it loads a video.
    if (state === PLAYING || state === UNSTARTED || state === CUED) this.applyVolume();

    if (state !== PLAYING && state !== BUFFERING && this.status.playing)
      this.idleSince = Date.now();
    this.bufferingSince = state === BUFFERING ? (this.bufferingSince ?? Date.now()) : null;

    if (state === ENDED) this.finish();
    else if (state === PLAYING && this.wanted.isPaused) this.settle(PLAYING);
    else if (state === PAUSED && this.shouldPlay()) this.settle(PAUSED);
    else if ((state === UNSTARTED || state === CUED) && this.shouldPlay()) this.start();
    this.report();
  }

  /** YouTube's onError. */
  onError(code: number) {
    if (!this.loaded) return;
    if (code === 153) {
      return this.giveUp("YouTube does not accept this page. Its settings are wrong (error 153).");
    }
    const isFinal = code === 100 || code === 101 || code === 150;
    if (!isFinal) {
      // Often a network problem. Tries once more, and waits while there is no network.
      if (!this.around.isOnline()) return;
      if (!this.retried) {
        this.load(this.loaded, this.progress()?.position);
        this.retried = true;
        return;
      }
    }
    this.failures += 1;
    if (this.failures >= MAX_FAILURES) {
      // Rather than emptying the queue because of a problem with this device.
      return this.giveUp(`${MAX_FAILURES} videos in a row could not be played here.`);
    }
    const video = { id: this.loaded.videoId, isFinal };
    this.moveOn((queueId) => this.events.onFailed(queueId, video));
  }

  private shouldPlay() {
    return this.loaded !== null && !this.wanted.isPaused && this.problem === null;
  }

  private isRunning() {
    const state = this.player.getPlayerState();
    return state === PLAYING || state === BUFFERING;
  }

  private command(run: () => void) {
    this.commandAt = Date.now();
    run();
  }

  private start() {
    this.command(() => this.player.playVideo());
  }

  private load(item: QueueItem, startAt = 0) {
    this.loaded = item;
    this.started = false;
    this.startAt = startAt;
    this.idleSince = Date.now();
    this.bufferingSince = null;
    this.retried = false;
    clearTimeout(this.settling);
    const video = { videoId: item.videoId, startSeconds: startAt };
    this.command(() =>
      this.wanted.isPaused ? this.player.cueVideoById(video) : this.player.loadVideoById(video),
    );
  }

  private finish() {
    // Also ignores a second "ended" for a video that was already left.
    if (!this.loaded || !this.started) return;
    if (this.wanted.isRepeat) {
      this.started = false;
      this.startAt = 0;
      this.idleSince = Date.now();
      this.command(() => {
        this.player.seekTo(0, true);
        this.player.playVideo();
      });
      return;
    }
    this.moveOn(this.events.onEnded);
  }

  /**
   * Loads the next video right here, inside YouTube's event: that is when browsers
   * allow it in a background tab. Only then tells the room.
   */
  private moveOn(tell: (queueId: string) => void) {
    const left = this.loaded!;
    if (this.wanted.next) this.load(this.wanted.next);
    else {
      this.loaded = null;
      this.started = false;
    }
    tell(left.queueId);
  }

  private giveUp(problem: string) {
    this.problem = problem;
    this.updateStatus();
  }

  /** Waits a moment, to tell a real pause or start from a passing one. */
  private settle(state: typeof PLAYING | typeof PAUSED) {
    clearTimeout(this.settling);
    const isEcho = Date.now() - this.commandAt < ECHO_MS;
    if (state === PLAYING && (isEcho || !this.around.isUserInPlayer())) {
      this.command(() => this.player.pauseVideo());
      return;
    }
    this.settling = setTimeout(() => {
      if (this.player.getPlayerState() !== state || !this.around.isUserInPlayer()) return;
      const isPaused = state === PAUSED;
      if (this.wanted.isPaused !== isPaused) this.events.onUserPaused(isPaused);
    }, SETTLE_MS);
  }

  /** Looks after a player that got stuck: a missed event, or a blocked start. */
  private tick() {
    const state = this.player.getPlayerState();
    const now = Date.now();
    if (state === BUFFERING) {
      this.bufferingSince ??= now;
      if (this.shouldPlay() && now - this.bufferingSince > STUCK_MS && this.around.isOnline()) {
        this.load(this.loaded!, this.progress()?.position);
      }
    } else if (state !== PLAYING && this.shouldPlay() && now - this.idleSince > IDLE_MS) {
      if (state === ENDED) {
        if (this.started) this.finish();
        else this.load(this.loaded!, this.startAt);
      } else this.start();
    }
    this.report();
  }

  private applyVolume() {
    this.player.setVolume(this.wanted.volume);
    if (this.wanted.isMuted) this.player.mute();
    else this.player.unMute();
  }

  private report() {
    this.updateStatus();
    const progress = this.progress();
    if (!progress) {
      this.reported = null;
      return;
    }
    const last = this.reported;
    const now = Date.now();
    const expected = last && last.position + (last.playing ? (now - last.at) / 1000 : 0);
    const isExpected =
      last?.queueId === progress.queueId &&
      last.playing === progress.playing &&
      Math.abs(expected! - progress.position) < DRIFT_S;
    if (isExpected) return;
    this.reported = { ...progress, at: now };
    this.events.onProgress(progress);
  }

  private updateStatus() {
    const playing = this.loaded !== null && this.player.getPlayerState() === PLAYING;
    const waiting = this.shouldPlay() && !this.isRunning();
    if (!waiting) this.idleSince = Date.now();
    const status: EngineStatus = {
      playing,
      blocked: waiting && Date.now() - this.idleSince > BLOCKED_MS,
      problem: this.problem,
    };
    const last = this.status;
    if (
      status.playing === last.playing &&
      status.blocked === last.blocked &&
      status.problem === last.problem
    ) {
      return;
    }
    this.status = status;
    this.events.onStatus(status);
  }
}
