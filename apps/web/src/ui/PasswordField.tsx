import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import Field from "./Field";
import IconButton from "./IconButton";

/** A password, with a button to look at what was typed: wrong ones are counted. */
export default function PasswordField(props: ComponentProps<typeof Field>) {
  const [isShown, setIsShown] = useState(false);
  return (
    <Field
      {...props}
      type={isShown ? "text" : "password"}
      autoCapitalize="none"
      spellCheck={false}
      end={
        <IconButton
          icon={isShown ? EyeOff : Eye}
          label={isShown ? "Hide password" : "Show password"}
          onClick={() => setIsShown(!isShown)}
        />
      }
    />
  );
}
