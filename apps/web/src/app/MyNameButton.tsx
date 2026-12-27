import { MAX_PERSON_NAME } from "@pqu/shared";
import { Check, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import DialogAction from "../ui/DialogAction";
import Field from "../ui/Field";
import IconButton from "../ui/IconButton";
import { setMyName, useMyName } from "./myName";

/** Shows and changes this person's name. */
export default function MyNameButton() {
  const { name } = useMyName();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        icon={UserRound}
        label={name ? `Your name: ${name}` : "Add your name"}
        onClick={() => setOpen(true)}
      />
      {open && (
        <Dialog title="Your name" onClose={() => setOpen(false)}>
          <NameForm start={name} onDone={() => setOpen(false)} />
        </Dialog>
      )}
    </>
  );
}

function NameForm({ start, onDone }: { start: string; onDone: () => void }) {
  const [name, setName] = useState(start);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMyName(name);
    onDone();
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Name"
        hint="The room sees it on videos you add from now on. Leave it empty to show none."
        autoFocus
        autoComplete="nickname"
        maxLength={MAX_PERSON_NAME}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <DialogAction>
        <Button type="submit" icon={Check}>
          Save
        </Button>
      </DialogAction>
    </form>
  );
}
