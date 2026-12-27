import { useSyncExternalStore } from "react";

function widthHook(least: string) {
  const media = window.matchMedia(`(min-width: ${least})`);
  const watch = (tell: () => void) => {
    media.addEventListener("change", tell);
    return () => media.removeEventListener("change", tell);
  };
  return () => useSyncExternalStore(watch, () => media.matches);
}

/** Whether there is room for two columns. The same width as Tailwind's "lg". */
export const useIsWide = widthHook("64rem");
/** Whether there is also room for tiles instead of rows. The same as "xl". */
export const useIsRoomy = widthHook("80rem");
