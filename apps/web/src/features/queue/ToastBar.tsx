import { Plus, Replace, Undo2, X } from "lucide-react";
import { closeToast, undoLast, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import { askForVersion } from "../find/OtherVersions";
import { addVideos } from "./addVideos";

/** Says what just happened, with Undo or what else can be done about it. */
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
          {toast.skipped && (
            <button
              type="button"
              onClick={() => {
                askForVersion(toast.skipped!, { place: "next" });
                closeToast();
              }}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 font-semibold underline"
            >
              <Replace aria-hidden className="size-5 max-sm:hidden" />
              <span>
                <span className="max-sm:sr-only">Find </span>another version
              </span>
            </button>
          )}
          {toast.duplicate && (
            <button
              type="button"
              disabled={!ready}
              onClick={() => addVideos([toast.duplicate!], { again: true })}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 font-semibold underline"
            >
              <Plus aria-hidden className="size-5" />
              Add anyway
            </button>
          )}
          {toast.undo && (
            <button
              type="button"
              disabled={!ready}
              onClick={undoLast}
              className="flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold underline"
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
