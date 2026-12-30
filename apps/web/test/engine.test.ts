import type { PlayerProgress } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PlayerEngine,
  type EngineStatus,
  type Wanted,
  type YouTubePlayer,
} from "../src/features/player/engine";

const item = (name: string) => ({ queueId: name.repeat(12), videoId: name.repeat(11) });
const wanted = (names: string, changes: Partial<Wanted> = {}): Wanted => ({
  item: names[0] ? item(names[0]) : undefined,
  next: names[1] ? item(names[1]) : undefined,
  isPaused: false,
  isRepeat: false,
  volume: 80,
  isMuted: false,
  ...changes,
});

/** Behaves like YouTube's player, with videos of 60 seconds. */
class FakePlayer implements YouTubePlayer {
  engine!: PlayerEngine;
  state = -1;
  video = "";
  position = 0;
  volume = 100;
  muted = false;
  /** The browser does not allow playing. */
  blocked = false;
  calls: string[] = [];

  set(state: number) {
    this.state = state;
    this.engine?.onState(state);
  }
  loadVideoById({ videoId, startSeconds = 0 }: { videoId: string; startSeconds?: number }) {
    this.calls.push(`load ${videoId[0]} ${startSeconds}`);
    this.video = videoId[0]!;
    this.position = startSeconds;
    this.volume = 100; // YouTube forgets it.
    this.state = this.blocked ? -1 : 3;
  }
  cueVideoById(video: { videoId: string; startSeconds?: number }) {
    this.loadVideoById(video);
    this.calls.push("cue");
    this.state = 5;
  }
  playVideo() {
    this.calls.push("play");
    if (!this.blocked && this.state !== 1) this.state = 3;
  }
  pauseVideo() {
    this.calls.push("pause");
    this.state = 2;
  }
  stopVideo() {
    this.calls.push("stop");
    this.state = 5;
  }
  seekTo(seconds: number) {
    this.calls.push(`seek ${seconds}`);
    this.position = seconds;
  }
  setVolume(volume: number) {
    this.volume = volume;
  }
  mute() {
    this.muted = true;
  }
  unMute() {
    this.muted = false;
  }
  getPlayerState = () => this.state;
  getCurrentTime = () => this.position;
  getDuration = () => 60;

  /** Time passes: a loading video starts, a playing one goes on. */
  run(seconds: number) {
    for (let i = 0; i < seconds; i += 1) {
      if (this.state === 3 && !this.blocked) this.set(1);
      else if (this.state === 1) this.position += 1;
      if (this.state === 1 && this.position >= 60) this.set(0);
      vi.advanceTimersByTime(1000);
    }
  }
}

let player: FakePlayer;
let engine: PlayerEngine;
let queue: string;
let user: boolean;
let online: boolean;
let log: string[];
let progress: PlayerProgress[];
let status: EngineStatus;

function start(names: string, changes: Partial<Wanted> = {}, startAt = 0, state = -1) {
  queue = names;
  player = new FakePlayer();
  const leave = (word: string) => (queueId: string) => {
    log.push(`${word} ${queueId[0]}`);
    queue = queue.replace(queueId[0]!, "");
    engine.follow(wanted(queue, changes));
  };
  const first = wanted(names, changes);
  player.video = names[0] ?? "";
  player.position = startAt;
  player.state = state;
  engine = new PlayerEngine(
    player,
    first,
    first.item ? { item: first.item, startAt } : null,
    { isUserInPlayer: () => user, isOnline: () => online },
    {
      onEnded: leave("ended"),
      onFailed: leave("failed"),
      onUserPaused: (isPaused) => log.push(isPaused ? "user paused" : "user played"),
      onProgress: (p) => progress.push(p),
      onStatus: (s) => (status = s),
    },
  );
  player.engine = engine;
  engine.begin();
}

beforeEach(() => {
  vi.useFakeTimers();
  user = false;
  online = true;
  log = [];
  progress = [];
  status = { playing: false, blocked: false, problem: null };
});
afterEach(() => {
  engine.destroy();
  vi.useRealTimers();
});

describe("moving on (P4)", () => {
  it("also when the video was already playing before the engine was there", () => {
    start("ab", {}, 0, 1);
    expect(progress.at(-1)?.playing).toBe(true);
    player.run(62);
    expect(log).toEqual(["ended a"]);
  });
  it("plays the queue to the end", () => {
    start("abc");
    player.run(200);
    expect(log).toEqual(["ended a", "ended b", "ended c"]);
    expect(player.calls.filter((c) => c.startsWith("load"))).toEqual(["load b 0", "load c 0"]);
    expect(player.calls.at(-1)).not.toBe("play");
    expect(status.playing).toBe(false);
  });
  it("loads the next video inside the event, before telling the room", () => {
    start("ab");
    player.run(5);
    const videoWhenTold: string[] = [];
    log.push = (...words) => videoWhenTold.push(player.video + words[0]);
    player.set(0);
    expect(videoWhenTold).toEqual(["bended a"]);
  });
  it("counts an ending once", () => {
    start("abc");
    player.run(5);
    player.set(0);
    engine.onState(0);
    engine.onState(0);
    expect(log).toEqual(["ended a"]);
  });
  it("notices an ending it was not told about", () => {
    start("ab");
    player.run(5);
    player.state = 0;
    vi.advanceTimersByTime(5000);
    expect(log).toEqual(["ended a"]);
  });
  it("repeats the video (Q8), and still follows Next", () => {
    start("ab", { isRepeat: true });
    player.run(130);
    expect(log).toEqual([]);
    expect(player.video).toBe("a");
    engine.follow(wanted("b", { isRepeat: true }));
    expect(player.video).toBe("b");
  });
  it("plays what the room wants when that changed as the video ended", () => {
    start("abc");
    player.run(5);
    player.set(0);
    engine.follow(wanted("cb"));
    expect(player.video).toBe("c");
  });
  it("stops when the queue is cleared, and starts with the next video added", () => {
    start("a");
    player.run(5);
    engine.follow(wanted(""));
    player.run(10);
    expect(player.state).toBe(5);
    engine.follow(wanted("b"));
    player.run(3);
    expect(player).toMatchObject({ video: "b", state: 1 });
  });
});

describe("a stuck player (P4)", () => {
  it("is started again", () => {
    start("a");
    player.run(5);
    player.set(2); // Paused by the phone, not by a person.
    vi.advanceTimersByTime(4000);
    player.run(1);
    expect(player.state).toBe(1);
    expect(log).toEqual([]);
  });
  it("asks for a press when the browser blocks it", () => {
    start("a");
    player.blocked = true;
    player.state = -1;
    vi.advanceTimersByTime(9000);
    expect(status.blocked).toBe(true);
    player.blocked = false;
    player.set(1);
    expect(status).toMatchObject({ blocked: false, playing: true });
  });
  it("loads the video again after 30 seconds of loading, where it was", () => {
    start("a");
    player.run(20);
    player.blocked = true;
    player.set(3);
    vi.advanceTimersByTime(32_000);
    expect(player.calls.at(-1)).toMatch(/^load a 1\d$/);
  });
  it("is left alone without a network", () => {
    start("a");
    player.run(20);
    online = false;
    player.set(3);
    const calls = player.calls.length;
    vi.advanceTimersByTime(120_000);
    expect(player.calls.length).toBe(calls);
  });
});

describe("pausing", () => {
  it("follows the room", () => {
    start("a");
    player.run(5);
    engine.follow(wanted("a", { isPaused: true }));
    vi.advanceTimersByTime(10_000);
    expect(player.state).toBe(2);
    engine.follow(wanted("a"));
    player.run(2);
    expect(player.state).toBe(1);
  });
  it("does not start a new video in a paused room", () => {
    start("ab");
    player.run(5);
    engine.follow(wanted("b", { isPaused: true }));
    vi.advanceTimersByTime(10_000);
    expect(player).toMatchObject({ video: "b", state: 5 });
  });
  it("in YouTube's controls pauses and continues the room (P7)", () => {
    start("a");
    player.run(5);
    user = true;
    player.set(2);
    vi.advanceTimersByTime(500);
    expect(log).toEqual(["user paused"]);
    engine.follow(wanted("a", { isPaused: true }));
    vi.advanceTimersByTime(5000);
    player.set(1);
    vi.advanceTimersByTime(500);
    expect(log).toEqual(["user paused", "user played"]);
  });
  it("is not concluded from seeking, or from the end of a video", () => {
    start("ab");
    player.run(5);
    user = true;
    player.set(2);
    vi.advanceTimersByTime(100);
    player.set(3);
    player.set(1);
    player.set(2);
    player.set(0);
    vi.advanceTimersByTime(1000);
    expect(log).toEqual(["ended a"]);
  });
  it("is kept when the video starts late", () => {
    start("a");
    engine.follow(wanted("a", { isPaused: true }));
    player.set(1);
    expect(player.state).toBe(2);
    expect(log).toEqual([]);
  });
});

describe("videos that cannot be played (P9)", () => {
  it("are skipped", () => {
    start("abc");
    engine.onError(150);
    expect(log).toEqual(["failed a"]);
    expect(player.video).toBe("b");
  });
  it("get a second chance when it may be the network", () => {
    start("ab");
    engine.onError(5);
    expect(log).toEqual([]);
    engine.onError(5);
    expect(log).toEqual(["failed a"]);
  });
  it("do not empty the queue when the device is the problem", () => {
    start("abcdefgh");
    for (let i = 0; i < 8; i += 1) engine.onError(150);
    expect(log).toHaveLength(4);
    expect(status.problem).toContain("5 videos in a row");
    start("ab");
    engine.onError(153);
    expect(log).toHaveLength(4);
  });
});

describe("moving the video (Q16)", () => {
  it("goes there, says so, and plays on", () => {
    start("ab");
    player.run(5);
    engine.seek(item("a").queueId, 40);
    expect(player.calls.at(-1)).toBe("seek 40");
    expect(progress.at(-1)).toMatchObject({ position: 40, playing: true });
    player.run(25);
    expect(log).toEqual(["ended a"]);
  });
  it("does not start a paused video, or one that has not begun", () => {
    start("a");
    player.run(5);
    engine.follow(wanted("a", { isPaused: true }));
    engine.seek(item("a").queueId, 30);
    expect([player.state, player.position]).toEqual([2, 30]);

    engine.destroy();
    start("a", { isPaused: true }, 0, 5);
    engine.seek(item("a").queueId, 30);
    expect([player.state, player.position]).toEqual([5, 30]);
    expect(engine.progress()).toMatchObject({ position: 30, playing: false });
  });
  it("is ignored for a video that is over", () => {
    start("ab");
    player.run(5);
    engine.follow(wanted("b"));
    player.run(3);
    engine.seek(item("a").queueId, 40);
    expect(player.position).toBeLessThan(5);
  });
});

describe("progress (Q10, P6)", () => {
  it("is reported only when something other than time changed it", () => {
    start("a");
    player.run(20);
    const count = progress.length;
    expect(count).toBeLessThanOrEqual(3);
    player.run(20);
    expect(progress.length).toBe(count);
    player.position = 5; // Someone moved the slider.
    player.run(1);
    expect(progress.length).toBe(count + 1);
    expect(progress.at(-1)!.position).toBeLessThan(8);
  });
  it("starts from where the last player was", () => {
    start("a", {}, 42);
    expect(engine.progress()?.position).toBe(42);
  });
});

it("applies the room's volume again for every video", () => {
  start("ab");
  player.run(70);
  expect(player.video).toBe("b");
  expect(player.volume).toBe(80);
  engine.follow(wanted("b", { volume: 20, isMuted: true }));
  expect(player).toMatchObject({ volume: 20, muted: true });
});
