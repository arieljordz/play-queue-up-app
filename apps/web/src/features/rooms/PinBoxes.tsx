import { PIN_LENGTH } from "@pqu/shared";
import { useId, type ReactNode, type Ref } from "react";

type Props = {
  ref?: Ref<HTMLInputElement>;
  value: string;
  onValue: (value: string) => void;
  error?: ReactNode;
  autoFocus?: boolean;
  readOnly?: boolean;
};

/**
 * One box per digit. They are only a picture: a single invisible text box lies on top,
 * so pasting, deleting and screen readers work as usual.
 */
export default function PinBoxes({ value, onValue, error, ...props }: Props) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-center font-medium">
        PIN
      </label>
      <div className="group relative mx-auto w-fit">
        <div aria-hidden className="flex gap-3">
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <span
              key={i}
              data-next={i === Math.min(value.length, PIN_LENGTH - 1) || undefined}
              className={`flex h-16 w-14 items-center justify-center rounded-xl border-2 bg-page group-focus-within:data-next:border-accent group-focus-within:data-next:ring-2 group-focus-within:data-next:ring-accent ${error ? "border-accent" : "border-muted"}`}
            >
              {i < value.length && <span className="size-3.5 rounded-full bg-ink" />}
            </span>
          ))}
        </div>
        <input
          id={id}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
          aria-invalid={error ? true : undefined}
          value={value}
          onChange={(event) => onValue(event.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH))}
          // Typing always goes on after the last digit, wherever the boxes were pressed.
          onSelect={({ currentTarget: box }) => {
            const end = box.value.length;
            if (box.selectionStart === box.selectionEnd && box.selectionEnd !== end) {
              box.setSelectionRange(end, end);
            }
          }}
          className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
          {...props}
        />
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-center text-sm font-medium text-accent-ink"
        >
          {error}
        </p>
      )}
      <p id={`${id}-hint`} className="text-center text-sm text-muted">
        {PIN_LENGTH} digits. The last one lets you in.
      </p>
    </div>
  );
}
