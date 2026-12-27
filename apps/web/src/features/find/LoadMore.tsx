import { useEffect, useEffectEvent, useRef } from "react";

/** Loads the next page when it comes into view. */
export default function LoadMore({ busy, onMore }: { busy: boolean; onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const more = useEffectEvent(onMore);
  useEffect(() => {
    if (busy) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) more();
      },
      // The second is for when the list scrolls in its own box. Older browsers skip it,
      // and load once the end is in view.
      { rootMargin: "600px", scrollMargin: "600px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [busy]);
  return (
    <div ref={ref} role="status">
      Loading more…
    </div>
  );
}
