import type { ComponentProps } from "react";
import Field from "./Field";

/** Digits only, with the number keyboard on phones. */
export default function PinField({
  onValue,
  ...props
}: ComponentProps<typeof Field> & { onValue: (value: string) => void }) {
  return (
    <Field
      inputMode="numeric"
      autoComplete="off"
      minLength={4}
      maxLength={8}
      onChange={(event) => onValue(event.target.value.replace(/\D/g, ""))}
      {...props}
    />
  );
}
