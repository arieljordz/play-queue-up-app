import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"button">, "children"> & { icon: LucideIcon; label: string };

/** A button with only an icon. The label is read out, and shown on hover. */
export default function IconButton({ icon: Icon, label, className = "", ...props }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-neutral-300 disabled:opacity-40 aria-pressed:bg-teal-700 aria-pressed:text-white dark:hover:bg-neutral-700 ${className}`}
      {...props}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
