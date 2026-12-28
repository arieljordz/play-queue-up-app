import type { Video } from "@pqu/shared";
import { run, showToast } from "../../live/roomStore";

/** Pauses the room and plays the video on YouTube itself, in a new tab (F11). */
export function openOnYouTube(video: Video) {
  run({ type: "playback.set", isPaused: true });
  window.open(`https://www.youtube.com/watch?v=${video.id}`, "_blank", "noopener");
  showToast("The room is paused. Press play here when the video on YouTube is over.");
}
