import { Download } from "lucide-react";
import { buttonClass } from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import qr from "./instapay-qr.jpg";

/** How to send the maker of the app something, outside the app (T11). */
export default function SupportDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Support" onClose={onClose}>
      <p>Enjoying the app? Buy me a coffee ☕</p>
      <img
        src={qr}
        alt="InstaPay QR code"
        className="mx-auto aspect-square w-full max-w-64 rounded-lg bg-white object-contain p-3"
      />
      <div className="text-center">
        <p className="font-semibold">AR**L S.</p>
        <p className="text-sm text-muted">Scan with GCash, Maya or your bank app</p>
      </div>
      <DialogAction>
        {/* A phone cannot scan its own screen, but its bank app can open the picture. */}
        <a href={qr} download="support-instapay-qr.jpg" className={buttonClass("main")}>
          <Download aria-hidden className="size-5 shrink-0 max-sm:size-4" />
          Save QR
        </a>
      </DialogAction>
    </Dialog>
  );
}
