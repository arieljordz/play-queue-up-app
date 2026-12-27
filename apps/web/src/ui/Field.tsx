import { useId, type ComponentProps } from "react";

type Props = ComponentProps<"input"> & { label: string; hint?: string };

/** A labelled text box. */
export default function Field({ label, hint, className = "", ...props }: Props) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`min-h-11 w-full rounded-lg border border-neutral-500 bg-transparent px-3 text-base ${className}`}
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-neutral-600 dark:text-neutral-400">
          {hint}
        </p>
      )}
    </div>
  );
}
