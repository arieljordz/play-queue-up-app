import Dialog from "../ui/Dialog";
import { installSteps } from "./installSteps";

/** For browsers that do not let a page open their install window (T13). */
export default function InstallDialog({ onClose }: { onClose: () => void }) {
  const steps = installSteps(navigator.userAgent, navigator.maxTouchPoints);
  return (
    <Dialog title="Install app" onClose={onClose}>
      <div className="flex items-center gap-3">
        <img src="/icon-192.png" alt="" className="size-14 rounded-xl" />
        <p>Opens from its own icon, in its own window.</p>
      </div>
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-3">
            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-raised text-sm font-bold"
            >
              {index + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted">Already installed? Open it from its icon.</p>
    </Dialog>
  );
}
