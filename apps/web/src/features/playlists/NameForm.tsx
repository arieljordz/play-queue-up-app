import { MAX_PLAYLIST_NAME } from "@pqu/shared";
import { type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import Button from "../../ui/Button";
import DialogAction from "../../ui/DialogAction";
import Field from "../../ui/Field";
import Message from "../../ui/Message";

type Props = {
  name?: string;
  action: string;
  icon: LucideIcon;
  busy: boolean;
  error: Error | null;
  onName: (name: string) => void;
};

export default function NameForm({ name: start = "", action, icon, busy, error, onName }: Props) {
  const [name, setName] = useState(start);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onName(name);
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Name"
        required
        autoFocus
        maxLength={MAX_PLAYLIST_NAME}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      {error && <Message>{error.message}</Message>}
      <DialogAction>
        <Button type="submit" icon={icon} disabled={busy || !name.trim()}>
          {action}
        </Button>
      </DialogAction>
    </form>
  );
}
