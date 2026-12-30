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
      className={`flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-hover disabled:opacity-40 aria-pressed:bg-accent-soft aria-pressed:text-accent-ink ${className}`}
      {...props}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
