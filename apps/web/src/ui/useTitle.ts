import { useEffect } from "react";

/** The browser tab's title, which screen readers say when a page opens. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Play Queue Up`;
  }, [title]);
}
