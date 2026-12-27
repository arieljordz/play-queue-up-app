import { Undo2, X } from "lucide-react";
import { closeToast, undoLast, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

/** Says what just happened, with Undo where there is one. */
export default function ToastBar() {
  const toast = useRoom((state) => state.toast);
  const ready = useRoom((state) => state.ready);
  return (
    <div role="status">
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex animate-appear items-center gap-2 rounded-xl border border-line bg-raised py-1 pr-1 pl-4 shadow-lg"
        >
          <span className="line-clamp-2 flex-1">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              disabled={!ready}
              onClick={undoLast}
              className="flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold text-accent-ink underline"
            >
              <Undo2 aria-hidden className="size-5" />
              Undo
            </button>
          )}
          <IconButton icon={X} label="Close" onClick={closeToast} />
        </div>
      )}
    </div>
  );
}
