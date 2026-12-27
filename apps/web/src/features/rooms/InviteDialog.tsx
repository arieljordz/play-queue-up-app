import type { Room } from "@pqu/shared";
import { Check, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";

/** A QR code and link that open the room's PIN screen. They do not contain the PIN. */
export default function InviteDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const link = `${window.location.origin}/enter/${room.id}`;
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("Copied");
    } catch {
      setCopied("Could not copy. Select the link instead.");
    }
  };

  return (
    <Dialog title={`Invite to ${room.name}`} onClose={onClose}>
      <p>Scan this with a phone&apos;s camera, then enter the room&apos;s PIN.</p>
      <QRCodeSVG
        value={link}
        title={`QR code for ${room.name}`}
        marginSize={4}
        className="mx-auto h-auto w-full max-w-64 rounded-lg"
      />
      <p className="break-all select-all">{link}</p>
      <DialogAction>
        <span role="status">{copied}</span>
        <Button icon={copied === "Copied" ? Check : Copy} onClick={copy}>
          Copy link
        </Button>
      </DialogAction>
    </Dialog>
  );
}
