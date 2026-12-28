import { PASSWORD_HEADER, RESTORE_WORD, type BackupCheck } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { History } from "lucide-react";
import { useState } from "react";
import { queryClient, sendFile } from "../../app/api";
import Dialog from "../../ui/Dialog";
import Field from "../../ui/Field";
import Message from "../../ui/Message";
import DownloadBackup from "./DownloadBackup";
import { SecretForm } from "./SignInForms";

type Props = { file: File; check: BackupCheck; onClose: () => void; onDone: () => void };
type Saved = { name: string; password: string };

const madeAt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const ROWS = [
  ["Rooms", "rooms"],
  ["Library videos", "videos"],
  ["Playlists", "playlists"],
] as const;

/** Shows what would change, saves how things are now, and then replaces everything (A8). */
export default function RestoreBackup({ file, check, onClose, onDone }: Props) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [word, setWord] = useState("");
  const restore = useMutation({
    mutationFn: ({ password }: Saved) =>
      sendFile("/admin/restore", file, { [PASSWORD_HEADER]: encodeURIComponent(password) }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["admin-library"] });
      void queryClient.invalidateQueries();
      onDone();
    },
  });
  // Closing would not stop it.
  const close = () => !restore.isPending && onClose();

  return (
    <Dialog title="Restore this backup?" onClose={close}>
      <div className="space-y-2">
        <p className="wrap-anywhere">{file.name}</p>
        <p className="text-sm text-muted">
          {check.file.madeAt === null
            ? "The file does not say when it was made."
            : `Made ${madeAt.format(check.file.madeAt)}`}
        </p>
        <table className="w-full text-right tabular-nums">
          <thead className="text-sm text-muted">
            <tr className="border-b border-line">
              <td />
              <th className="py-1 font-medium">Now</th>
              <th className="py-1 font-medium">Backup</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, key]) => (
              <tr key={key} className="border-b border-line">
                <th className="py-1 text-left font-normal">{label}</th>
                <td>{check.now[key].toLocaleString("en")}</td>
                <td className="font-semibold">{check.file[key].toLocaleString("en")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {saved ? (
        <SecretForm
          key="restore"
          icon={History}
          look="danger"
          action="Restore"
          pending="Restoring…"
          disabled={word.trim().toUpperCase() !== RESTORE_WORD}
          onSubmit={() => restore.mutate(saved)}
          {...restore}
        >
          <Message look="info">
            How things are now was saved as <span className="wrap-anywhere">{saved.name}</span>.
            Check that it is in your downloads: it is the only way back.
          </Message>
          <Field
            label={`Type ${RESTORE_WORD} to replace everything`}
            autoComplete="off"
            autoCapitalize="characters"
            autoFocus
            value={word}
            onChange={(event) => setWord(event.target.value)}
          />
        </SecretForm>
      ) : (
        <DownloadBackup
          key="save"
          action="Save what is there now"
          onDone={(name, password) => setSaved({ name, password })}
        >
          <p>First, a backup of how things are now is downloaded, so that you can go back.</p>
        </DownloadBackup>
      )}
    </Dialog>
  );
}
