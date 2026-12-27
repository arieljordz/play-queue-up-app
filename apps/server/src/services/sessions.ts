import { randomBytes } from "node:crypto";
import type { Db, RoomDoc, SessionDoc } from "../db/db.js";
import { sha256 } from "./secrets.js";

export const ROOM_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const ADMIN_SESSION_MS = 60 * 60 * 1000;
/** For a device that is not asked for the password (A6), from the last time it was used. */
export const TRUSTED_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export type RoomSession = { sessionId: string; room: RoomDoc };
export type Sessions = ReturnType<typeof createSessions>;

/** Sign-ins. The browser holds a random token; the database only its hash. */
export function createSessions(db: Db) {
  const create = async (
    session: Pick<SessionDoc, "kind" | "roomId" | "secretId" | "trusted">,
    ms: number,
  ) => {
    const token = randomBytes(32).toString("base64url");
    await db.sessions.insertOne({
      _id: sha256(token),
      ...session,
      expiresAt: new Date(Date.now() + ms),
    });
    return token;
  };
  const find = async (token: string | undefined, kind: SessionDoc["kind"]) =>
    token
      ? db.sessions.findOne({ _id: sha256(token), kind, expiresAt: { $gt: new Date() } })
      : null;

  return {
    createForRoom: (room: RoomDoc) =>
      create({ kind: "room", roomId: room._id, secretId: room.pinAuth.salt }, ROOM_SESSION_MS),
    createForAdmin: (secretId: string) =>
      create({ kind: "admin", roomId: null, secretId }, ADMIN_SESSION_MS),
    createForTrusted: (secretId: string) =>
      create({ kind: "admin", roomId: null, secretId, trusted: true }, TRUSTED_SESSION_MS),

    /** The room this token opens, or null when signed out, or the PIN has changed since. */
    async findRoom(token: string | undefined): Promise<RoomSession | null> {
      const session = await find(token, "room");
      if (!session?.roomId) return null;
      const room = await db.rooms.findOne({ _id: session.roomId });
      if (room?.pinAuth.salt !== session.secretId) return null;
      return { sessionId: session._id, room };
    },

    /** The admin sign-in, or null when signed out, or the password has changed since. */
    async findAdmin(token: string | undefined): Promise<SessionDoc | null> {
      const session = await find(token, "admin");
      if (!session) return null;
      const admin = await db.settings.findOne({ _id: "admin" });
      return admin?.auth.salt === session.secretId ? session : null;
    },

    /** A trusted device was used: its 30 days start again. */
    renewTrusted: (token: string) =>
      db.sessions.updateOne(
        { _id: sha256(token), trusted: true },
        { $set: { expiresAt: new Date(Date.now() + TRUSTED_SESSION_MS) } },
      ),

    /** Ends one sign-in. Returns its id. */
    async end(token: string) {
      const id = sha256(token);
      await db.sessions.deleteOne({ _id: id });
      return id;
    },
    endAllInRoom: (roomId: string) => db.sessions.deleteMany({ roomId }),
    endAllAdmins: () => db.sessions.deleteMany({ kind: "admin" }),
  };
}
