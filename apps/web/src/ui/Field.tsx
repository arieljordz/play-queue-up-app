import { useId, type ComponentProps, type ReactNode } from "react";

type Props = ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: ReactNode;
  end?: ReactNode;
};

/** A labelled text box. The end is a button inside it, on the right. */
export default function Field({ label, hint, error, end, className = "", ...props }: Props) {
  const id = useId();
  const about = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-describedby={about || undefined}
          aria-invalid={error ? true : undefined}
          className={`min-h-11 w-full rounded-lg border border-muted bg-transparent px-3 text-base aria-invalid:border-accent ${end ? "pr-12" : ""} ${className}`}
          {...props}
        />
        {end && <span className="absolute inset-y-0 right-0">{end}</span>}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-accent-ink">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
