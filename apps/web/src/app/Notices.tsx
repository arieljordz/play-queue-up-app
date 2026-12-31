import { useSyncExternalStore } from "react";
import { RotateCw } from "lucide-react";
import Button from "../ui/Button";
import Message from "../ui/Message";
import { askAgain, useTrouble } from "./serverState";
import { useUpdate } from "./updates";

const watchOnline = (tell: () => void) => {
  window.addEventListener("online", tell);
  window.addEventListener("offline", tell);
  return () => {
    window.removeEventListener("online", tell);
    window.removeEventListener("offline", tell);
  };
};

/** What concerns the whole app: no connection, a sleeping server, a new version. */
export default function Notices() {
  const isOnline = useSyncExternalStore(watchOnline, () => navigator.onLine);
  const trouble = useTrouble();
  const message = !isOnline
    ? "You are offline. The app continues when you are connected."
    : trouble === "slow"
      ? "The server is waking up. After a quiet time this can take a minute."
      : trouble === "unreachable"
        ? "Cannot reach the server. Trying again…"
        : null;
  const waiting = useUpdate((state) => state.waiting);

  return (
    <>
      {message && <Message look="info">{message}</Message>}
      {isOnline && trouble === "stopped" && (
        // What could not be loaded may say so itself, with the same button.
        <div className="space-y-3 in-[body:has([data-problem])]:hidden">
          <Message look="info">Could not reach the server.</Message>
          <Button icon={RotateCw} onClick={() => void askAgain()}>
            Try again
          </Button>
        </div>
      )}
      {waiting && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3">
          <p role="status">A new version is ready.</p>
          <Button look="plain" icon={RotateCw} onClick={() => waiting.postMessage("update")}>
            Reload
          </Button>
        </div>
      )}
    </>
  );
}
