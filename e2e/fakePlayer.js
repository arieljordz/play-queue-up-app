// Served instead of YouTube's IFrame API. Plays nothing, but answers like the real one.
// The page shows which video is loaded, and tests end or break it with window.fakePlayer.
(() => {
  const ENDED = 0;
  const PLAYING = 1;
  const PAUSED = 2;
  const CUED = 5;

  class Player {
    constructor(target, { videoId, playerVars, events }) {
      this.events = events;
      this.state = -1;
      this.position = 0;
      this.since = 0;
      this.frame = document.createElement("div");
      this.frame.dataset.testid = "youtube";
      target.replaceWith(this.frame);
      window.fakePlayer = this;
      setTimeout(() => {
        events.onReady({ target: this });
        if (videoId) this.open(videoId, playerVars.start, playerVars.autoplay ? PLAYING : CUED);
      });
    }

    open(videoId, start = 0, state = PLAYING) {
      this.frame.dataset.video = videoId;
      this.state = -1;
      this.position = start;
      this.change(state);
    }
    change(state) {
      this.position = this.getCurrentTime();
      this.since = Date.now();
      this.state = state;
      this.frame.dataset.state = { [PLAYING]: "playing", [PAUSED]: "paused" }[state] ?? "stopped";
      // Like the real one, never while the app is still giving the command.
      setTimeout(() => this.events.onStateChange({ data: state, target: this }));
    }

    loadVideoById({ videoId, startSeconds }) {
      this.open(videoId, startSeconds);
    }
    cueVideoById({ videoId, startSeconds }) {
      this.open(videoId, startSeconds, CUED);
    }
    playVideo() {
      if (this.state !== PLAYING) this.change(PLAYING);
    }
    pauseVideo() {
      if (this.state !== PAUSED) this.change(PAUSED);
    }
    stopVideo() {
      this.change(CUED);
    }
    seekTo(seconds) {
      this.position = seconds;
      this.since = Date.now();
    }
    setVolume() {}
    mute() {}
    unMute() {}
    getPlayerState() {
      return this.state;
    }
    getCurrentTime() {
      return this.position + (this.state === PLAYING ? (Date.now() - this.since) / 1000 : 0);
    }
    getDuration() {
      return 100;
    }
    getIframe() {
      return this.frame;
    }
    destroy() {
      this.frame.remove();
    }

    /** For tests: the video is over. */
    end() {
      this.change(ENDED);
    }
    /** For tests: YouTube refuses the video. */
    fail(code) {
      this.events.onError({ data: code, target: this });
    }
  }

  window.YT = { Player };
  window.onYouTubeIframeAPIReady();
})();
