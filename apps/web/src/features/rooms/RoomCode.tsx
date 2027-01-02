import type { Room } from "@pqu/shared";
import { QRCodeSVG } from "qrcode.react";

/** Opens the room's PIN screen. Does not contain the PIN. */
export const inviteLink = (room: Room) => `${window.location.origin}/enter/${room.id}`;

/** The invite link as a QR code. */
export default function RoomCode({ room, className }: { room: Room; className: string }) {
  return (
    <QRCodeSVG
      value={inviteLink(room)}
      title={`QR code for ${room.name}`}
      marginSize={4}
      className={`rounded-lg ${className}`}
    />
  );
}
