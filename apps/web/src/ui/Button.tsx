import type { ComponentProps } from "react";

const LOOKS = {
  main: "bg-teal-700 text-white hover:bg-teal-800",
  plain:
    "bg-neutral-200 text-neutral-900 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700",
  danger: "bg-red-700 text-white hover:bg-red-800",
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
