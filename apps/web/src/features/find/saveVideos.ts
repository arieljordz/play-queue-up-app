import type { SaveResult } from "@pqu/shared";
import { api } from "../../app/api";
import { showToast } from "../../live/roomStore";

const videos = (count: number) =>
  `${count.toLocaleString("en")} ${count === 1 ? "video" : "videos"}`;

export function savedText({ added, already, leftOut }: SaveResult, place: string) {
  const parts = [
    added > 0 && `Added ${videos(added)} to ${place}.`,
    already > 0 && `${videos(already)} ${already === 1 ? "was" : "were"} already there.`,
    leftOut > 0 && `${videos(leftOut)} did not fit.`,
  ];
  return parts.filter(Boolean).join(" ");
}

/** Saves to the library, and says what happened. */
export async function saveVideos(videoIds: string[]) {
  try {
    const result = await api<SaveResult>("POST", "/library", { videoIds });
    showToast(savedText(result, "the library"));
  } catch (error) {
    showToast((error as Error).message);
  }
}
