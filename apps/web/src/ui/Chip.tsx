import type { ComponentProps } from "react";

/** A small round button that can be on, said with aria-pressed. */
export default function Chip(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-raised px-4 text-sm font-medium disabled:opacity-50 aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-ink"
      {...props}
    />
  );
}
