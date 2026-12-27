import type { ComponentProps } from "react";

export default function Button({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-lg bg-teal-700 px-4 font-medium text-white hover:bg-teal-800 disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
