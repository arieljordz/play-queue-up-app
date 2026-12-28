import type { ComponentProps } from "react";

/** A small round button that can be on, said with aria-pressed. */
export default function Chip(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-raised px-4 text-sm max-sm:px-3 font-medium disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-ink"
      {...props}
    />
  );
}
