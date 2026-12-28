import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState, type ReactNode } from "react";
import { fetchFile } from "../../app/api";
import PasswordField from "../../ui/PasswordField";
import { SecretForm } from "./SignInForms";

type Props = {
  /** Given the file's name, and the password that was right. */
  onDone: (name: string, password: string) => void;
  action?: string;
  children?: ReactNode;
};

/** Asks for the password, then downloads a backup of how things are now. */
export default function DownloadBackup({ onDone, action = "Download", children }: Props) {
  const [password, setPassword] = useState("");
  const download = useMutation({
    mutationFn: async () => {
      const name = `play-queue-up-${timeInName(new Date())}.jsonl.gz`;
      saveAs(await fetchFile("/admin/backup", { password }), name);
      return name;
    },
    onSuccess: (name) => onDone(name, password),
  });
  return (
    <SecretForm
      icon={Download}
      action={action}
      pending="Downloading…"
      onSubmit={download.mutate}
      {...download}
    >
      {children}
      <PasswordField
        label="Admin password"
        autoComplete="current-password"
        required
        autoFocus
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </SecretForm>
  );
}

/** Such as 2026-12-28-0930, in the device's own time. */
function timeInName(now: Date) {
  const two = (value: number) => String(value).padStart(2, "0");
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-");
  return `${day}-${two(now.getHours())}${two(now.getMinutes())}`;
}

function saveAs(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Some browsers start reading it a little later.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
