import type { Video } from "@pqu/shared";
import { useState } from "react";

export type Selection = ReturnType<typeof useSelection>;

/** Which videos of a list are ticked. Null ids: not selecting. */
export function useSelection() {
  const [ids, setIds] = useState<ReadonlySet<string> | null>(null);
  return {
    ids,
    set: (next: Iterable<string>) => setIds(new Set(next)),
    toggle: (id: string) =>
      setIds((before) => {
        const next = new Set(before);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    stop: () => setIds(null),
    of: <T extends Video>(videos: T[]) => videos.filter((video) => ids?.has(video.id)),
  };
}
