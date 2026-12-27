import type { SaveResult } from "@pqu/shared";
import { api } from "../../app/api";
import { showToast } from "../../live/roomStore";

const videos = (count: number) =>
  `${count.toLocaleString("en")} ${count === 1 ? "video" : "videos"}`;

/** Saves to the library, and says what happened. */
export async function saveVideos(videoIds: string[]) {
  try {
    const { added, already, leftOut } = await api<SaveResult>("POST", "/library", { videoIds });
    const parts = [
      added > 0 && `Saved ${videos(added)}.`,
      already > 0 && `${videos(already)} ${already === 1 ? "was" : "were"} already there.`,
      leftOut > 0 && `${videos(leftOut)} did not fit: the library is full.`,
    ];
    showToast(parts.filter(Boolean).join(" "));
  } catch (error) {
    showToast((error as Error).message);
  }
}
