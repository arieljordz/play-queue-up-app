import type { ComponentProps } from "react";

const LOOKS = {
  main: "bg-primary text-primary-ink hover:bg-primary-hover",
  plain: "border border-line bg-raised text-ink hover:bg-line",
  /** Leads to a question first. */
  delete: "border border-line text-accent-ink hover:border-accent hover:bg-accent-soft",
  /** Deletes. Only for the last step. */
  danger: "bg-accent text-white hover:bg-accent-hover",
};

type Props = ComponentProps<"button"> & { look?: keyof typeof LOOKS };

export default function Button({ look = "main", className = "", ...props }: Props) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-lg px-4 font-medium disabled:opacity-50 ${LOOKS[look]} ${className}`}
      {...props}
    />
  );
}
