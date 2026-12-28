import { useId, type ReactNode } from "react";

type Props = {
  label: string;
  hint: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (wanted: boolean) => void;
};

/** Something that is on or off, with what that means. */
export default function Switch({ label, hint, checked, disabled = false, onChange }: Props) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1 space-y-1">
        <label htmlFor={id} className="block font-medium">
          {label}
        </label>
        <p id={`${id}-about`} className="text-sm text-muted">
          {hint}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={`${id}-about`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group flex min-h-11 shrink-0 items-center rounded-lg px-1 disabled:opacity-50"
      >
        <span className="flex h-7 w-12 items-center rounded-full border border-muted bg-raised p-0.5 group-aria-checked:border-primary group-aria-checked:bg-primary">
          <span className="size-5 rounded-full bg-muted transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-primary-ink" />
        </span>
      </button>
    </div>
  );
}
