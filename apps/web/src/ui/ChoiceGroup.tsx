import type { LucideIcon } from "lucide-react";
import { useId } from "react";

type Props<T extends string> = {
  label: string;
  choices: readonly { value: T; label: string; icon: LucideIcon }[];
  value: T;
  onChoose: (value: T) => void;
};

/** One of a few, side by side in a menu. */
export default function ChoiceGroup<T extends string>(props: Props<T>) {
  const { label, choices, value, onChoose } = props;
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="space-y-1.5">
      <p id={id} className="text-sm text-muted">
        {label}
      </p>
      <div className="flex flex-wrap gap-1 rounded-lg border border-line p-1">
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            aria-pressed={choice.value === value}
            onClick={() => onChoose(choice.value)}
            className="flex min-h-11 flex-auto items-center justify-center gap-1.5 rounded-md px-1 text-sm font-medium whitespace-nowrap hover:bg-line aria-pressed:bg-primary aria-pressed:text-primary-ink"
          >
            <choice.icon aria-hidden className="size-4 shrink-0" />
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  );
}
