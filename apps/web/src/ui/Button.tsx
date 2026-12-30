import type { ComponentProps } from "react";
import { type LucideIcon } from "lucide-react";

const LOOKS = {
  main: "bg-primary text-primary-ink hover:bg-primary-hover",
  plain: "border border-line bg-raised text-ink hover:bg-hover",
  /** Leads to a question first. */
  delete: "border border-line text-accent-ink hover:border-accent hover:bg-accent-soft",
  /** Deletes. Only for the last step. */
  danger: "bg-accent text-on-accent hover:bg-accent-hover",
  /** Plays all of what is on the page. */
  play: "bg-accent text-on-accent hover:bg-accent-hover",
};

type Props = ComponentProps<"button"> & { icon: LucideIcon; look?: keyof typeof LOOKS };

/** Also for a link that looks like a button. */
export const buttonClass = (look: keyof typeof LOOKS, className = "") =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 max-sm:gap-1.5 max-sm:px-3 font-medium disabled:opacity-50 ${LOOKS[look]} ${className}`;

/** Every button with words has an icon too (T8). The icon is not read out. */
export default function Button({
  icon: Icon,
  look = "main",
  className = "",
  children,
  ...props
}: Props) {
  return (
    <button type="button" className={buttonClass(look, className)} {...props}>
      <Icon aria-hidden className="size-5 shrink-0 max-sm:size-4" />
      {children}
    </button>
  );
}
