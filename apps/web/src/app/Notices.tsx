import { useSyncExternalStore } from "react";
import Button from "../ui/Button";
import Message from "../ui/Message";
import { useServerState } from "./serverState";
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
  const trouble = useServerState((state) => state.trouble);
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
      {waiting && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-100 p-3 dark:bg-neutral-900">
          <p role="status">A new version is ready.</p>
          <Button look="plain" onClick={() => waiting.postMessage("update")}>
            Reload
          </Button>
        </div>
      )}
    </>
  );
}
