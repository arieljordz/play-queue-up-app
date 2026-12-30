import type { Video } from "@pqu/shared";

type Buttons = {
  play: () => void;
  pause: () => void;
  previous: () => void;
  next: (() => void) | null;
};

/** Lock-screen and media-key controls, where the browser offers them to this page. */
export function showMediaSession(video: Video | undefined, playing: boolean, buttons: Buttons) {
  if (!("mediaSession" in navigator)) return;
  if (!video) return clearMediaSession();
  const session = navigator.mediaSession;
  session.metadata = new MediaMetadata({
    title: video.title,
    artist: video.channelTitle,
    artwork: [{ src: video.thumbnailUrl }],
  });
  session.playbackState = playing ? "playing" : "paused";
  setButton("play", buttons.play);
  setButton("pause", buttons.pause);
  setButton("previoustrack", buttons.previous);
  setButton("nexttrack", buttons.next);
}

export function clearMediaSession() {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.playbackState = "none";
  for (const action of ["play", "pause", "previoustrack", "nexttrack"] as const) {
    setButton(action, null);
  }
}

function setButton(action: MediaSessionAction, run: (() => void) | null) {
  try {
    navigator.mediaSession.setActionHandler(action, run);
  } catch {
    // This browser does not know the button.
  }
}
