import { PIN_LENGTH } from "@pqu/shared";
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
      minLength={PIN_LENGTH}
      maxLength={PIN_LENGTH}
      onChange={(event) => onValue(event.target.value.replace(/\D/g, ""))}
      {...props}
    />
  );
}
