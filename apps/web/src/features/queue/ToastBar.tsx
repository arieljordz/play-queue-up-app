import { X } from "lucide-react";
import { closeToast, undoLast, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

/** Says what just happened, with Undo where there is one. */
export default function ToastBar({ floating = true }) {
  const toast = useRoom((state) => state.toast);
  const ready = useRoom((state) => state.ready);
  return (
    <div
      role="status"
      className={
        floating
          ? "fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 mx-auto lg:bottom-0 max-w-2xl p-4"
          : undefined
      }
    >
      {toast && (
        <div
          key={toast.id}
          className="flex items-center gap-2 rounded-xl bg-neutral-800 py-1 pr-1 pl-4 text-white shadow-lg dark:bg-neutral-700"
        >
          <span className="line-clamp-2 flex-1">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              disabled={!ready}
              onClick={undoLast}
              className="min-h-11 rounded-lg px-3 font-semibold text-teal-300 underline"
            >
              Undo
            </button>
          )}
          <IconButton icon={X} label="Close" onClick={closeToast} />
        </div>
      )}
    </div>
  );
}
