import { useSyncExternalStore } from "react";

// The same width as Tailwind's "lg".
const wide = window.matchMedia("(min-width: 64rem)");
const watch = (tell: () => void) => {
  wide.addEventListener("change", tell);
  return () => wide.removeEventListener("change", tell);
};

/** Whether there is room for two columns. */
export const useIsWide = () => useSyncExternalStore(watch, () => wide.matches);
