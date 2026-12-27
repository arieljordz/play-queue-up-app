import { randomBytes } from "node:crypto";
import {
  MAX_ROOMS,
  type CreateRoomInput,
  type Room,
  type RoomWithDevices,
  type UpdateRoomInput,
} from "@pqu/shared";
import type { Db, RoomDoc } from "../db/db.js";
import type { Live } from "../live/live.js";
import type { Attempts } from "./attempts.js";
import type { Library } from "./library.js";
import type { Players } from "./players.js";
import type { Playlists } from "./playlists.js";
import type { Queues } from "./queues.js";
import { AppError, roomGone } from "./errors.js";
import { hashSecret, secretMatches } from "./secrets.js";
import type { Sessions } from "./sessions.js";
import { createTurns } from "./turns.js";

/** What browsers may see. Never the PIN's hash. */
export const publicRoom = ({ _id, name, avatar }: RoomDoc): Room => ({ id: _id, name, avatar });

export type Rooms = ReturnType<typeof createRooms>;

type Needs = {
  db: Db;
  sessions: Sessions;
  attempts: Attempts;
  queues: Queues;
  players: Players;
  library: Library;
  playlists: Playlists;
  live: Live;
};

export function createRooms(needs: Needs) {
  const { db, sessions, attempts, queues, players, library, playlists, live } = needs;
  const inTurn = createTurns();

  return {
    async list(): Promise<RoomWithDevices[]> {
      const docs = await db.rooms.find().sort({ createdAt: 1, _id: 1 }).toArray();
      return docs.map((doc) => ({ ...publicRoom(doc), devices: live.countDevices(doc._id) }));
    },

    /** Whether all of these different rooms exist. */
    exist: async (ids: string[]) =>
      (await db.rooms.countDocuments({ _id: { $in: ids } })) === ids.length,

    /** Checks the PIN. Returns the room and the token of the new sign-in. */
    async enter({ roomId, pin, address }: { roomId: string; pin: string; address: string }) {
      const doc = await db.rooms.findOne({ _id: roomId });
      if (!doc) throw roomGone();
      await attempts({
        key: `room:${roomId}`,
        address,
        matches: () => secretMatches(pin, doc.pinAuth),
        wrong: { code: "WRONG_PIN", message: "Wrong PIN" },
      });
      return { room: publicRoom(doc), token: await sessions.createForRoom(doc) };
    },

    /** One at a time, so two created together cannot pass the limit. */
    create: ({ name, avatar, pin }: CreateRoomInput) =>
      inTurn("create", async () => {
        if ((await db.rooms.countDocuments()) >= MAX_ROOMS) {
          throw new AppError(409, "TOO_MANY_ROOMS", `There can be up to ${MAX_ROOMS} rooms`);
        }
        const doc: RoomDoc = {
          _id: randomBytes(8).toString("hex"),
          name,
          avatar,
          pinAuth: await hashSecret(pin),
          createdAt: new Date(),
        };
        await db.rooms.insertOne(doc);
        return publicRoom(doc);
      }),

    /** A new PIN signs every device out of the room. */
    async update(roomId: string, { name, avatar, pin }: UpdateRoomInput) {
      const changes = {
        ...(name !== undefined && { name }),
        ...(avatar !== undefined && { avatar }),
        ...(pin !== undefined && { pinAuth: await hashSecret(pin) }),
      };
      const doc =
        Object.keys(changes).length > 0
          ? await db.rooms.findOneAndUpdate(
              { _id: roomId },
              { $set: changes },
              { returnDocument: "after" },
            )
          : await db.rooms.findOne({ _id: roomId });
      if (!doc) throw roomGone();
      const room = publicRoom(doc);
      if (pin === undefined) {
        live.updateRoom(room);
      } else {
        // Old sign-ins already stopped working: they belong to the old PIN.
        live.closeRoom(roomId, "pin-changed");
        await sessions.endAllInRoom(roomId);
      }
      return room;
    },

    /** Deletes the room and everything in it. */
    async remove(roomId: string) {
      const { deletedCount } = await db.rooms.deleteOne({ _id: roomId });
      live.closeRoom(roomId, "deleted");
      await Promise.all([
        sessions.endAllInRoom(roomId),
        queues.remove(roomId),
        players.remove(roomId),
        library.remove(roomId),
        playlists.remove(roomId),
        db.attempts.deleteOne({ _id: `room:${roomId}` }),
      ]);
      if (deletedCount === 0) throw roomGone();
    },

    /** This device leaves its room. */
    async leave(token: string) {
      live.closeSession(await sessions.end(token));
    },
  };
}
