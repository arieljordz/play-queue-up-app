import { MAX_BACKUP_BYTES, type BackupCheck } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { ApiError, sendFile } from "../../app/api";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import Message from "../../ui/Message";
import DownloadBackup from "./DownloadBackup";
import RestoreBackup from "./RestoreBackup";

type Open = "download" | "restore" | null;

/** Saves everything in the rooms to a file, and brings it back (A8). */
export default function ManageBackup() {
  const picker = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<Open>(null);
  const [done, setDone] = useState("");
  const check = useMutation({
    mutationFn: (file: File) => {
      if (file.size > MAX_BACKUP_BYTES) throw new ApiError("INVALID", "This file is too big.");
      return sendFile<BackupCheck>("/admin/backup/check", file);
    },
    onSuccess: () => setOpen("restore"),
  });
  const file = check.variables;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Backup</h2>
      <p role="status" className="rounded-lg bg-raised p-3 empty:hidden">
        {done}
      </p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <Card title="Download a backup">
          <p>All rooms with their PINs, queues, libraries and playlists, in one file.</p>
          <p className="text-sm text-muted">
            Keep it private: the PINs could be worked out from it. Sign-ins, the admin password and
            the YouTube usage are not in it.
          </p>
          <Button
            icon={Download}
            onClick={() => {
              setDone("");
              setOpen("download");
            }}
          >
            Download
          </Button>
        </Card>
        <Card title="Restore a backup">
          <p>Replaces everything in the app by what is in a file.</p>
          <p className="text-sm text-muted">
            You first see what is in the file. Rooms made after it are lost, and every device has to
            enter its PIN again.
          </p>
          <input
            ref={picker}
            type="file"
            accept=".gz"
            hidden
            aria-label="Backup file"
            onChange={(event) => {
              const chosen = event.target.files?.[0];
              event.target.value = ""; // So that the same one can be chosen again.
              if (chosen) check.mutate(chosen);
            }}
          />
          <Button
            look="plain"
            icon={Upload}
            disabled={check.isPending}
            onClick={() => {
              setDone("");
              picker.current?.click();
            }}
          >
            {check.isPending ? "Checking the file…" : "Choose a file"}
          </Button>
          {check.error && <Message>{check.error.message}</Message>}
        </Card>
      </div>
      {open === "download" && (
        <Dialog title="Download a backup" onClose={() => setOpen(null)}>
          <DownloadBackup
            onDone={(name) => {
              setOpen(null);
              setDone(`The backup was downloaded as ${name}.`);
            }}
          />
        </Dialog>
      )}
      {open === "restore" && file && check.data && (
        <RestoreBackup
          file={file}
          check={check.data}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            setDone("The backup was restored. Every device has to enter its PIN again.");
          }}
        />
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}
