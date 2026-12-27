import { create } from "zustand";
import { useIsRoomy } from "../../ui/useIsWide";

export type VideoLayout = "list" | "grid";
const KEY = "videos";

function read(): VideoLayout | null {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "list" || saved === "grid" ? saved : null;
  } catch {
    return null; // Storage is turned off.
  }
}

const useChosen = create<{ layout: VideoLayout | null }>(() => ({ layout: read() }));

/** How Find shows videos (L7). Until someone chooses, whatever suits the screen. */
export function useVideoLayout(): VideoLayout {
  const isRoomy = useIsRoomy();
  return useChosen((state) => state.layout) ?? (isRoomy ? "grid" : "list");
}

export function setVideoLayout(layout: VideoLayout) {
  useChosen.setState({ layout });
  try {
    localStorage.setItem(KEY, layout);
  } catch {
    // Storage is turned off, so it lasts until the page closes.
  }
}
