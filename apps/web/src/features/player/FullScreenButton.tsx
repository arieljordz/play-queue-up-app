import { Maximize, Minimize } from "lucide-react";
import { useSyncExternalStore } from "react";
import { showToast } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

const watch = (tell: () => void) => {
  document.addEventListener("fullscreenchange", tell);
  return () => document.removeEventListener("fullscreenchange", tell);
};
const isFull = () => document.fullscreenElement !== null;

/** Fills the screen with the whole page, so the controls and the queue stay. */
export default function FullScreenButton({ className = "" }: { className?: string }) {
  const full = useSyncExternalStore(watch, isFull);
  // iPhones cannot do this for a page.
  if (!document.fullscreenEnabled) return null;
  const toggle = () =>
    (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() =>
      showToast("The browser did not allow full screen."),
    );
  return (
    <IconButton
      icon={full ? Minimize : Maximize}
      label={full ? "Leave full screen" : "Full screen"}
      className={className}
      onClick={() => void toggle()}
    />
  );
}
