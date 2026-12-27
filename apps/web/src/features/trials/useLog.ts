import { useCallback, useState } from "react";

/** A list of timed lines, to read or copy as the trial's result. */
export function useLog() {
  const [lines, setLines] = useState<string[]>([]);
  const log = useCallback((text: string) => {
    const time = new Date().toLocaleTimeString("en-GB");
    const tab = document.hidden ? "hidden" : "visible";
    setLines((prev) => [...prev, `${time}  [${tab}]  ${text}`]);
  }, []);
  return { lines, log };
}
