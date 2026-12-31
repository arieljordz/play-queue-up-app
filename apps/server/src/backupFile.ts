// The format of a backup: zipped, one document per line, each after its collection's name.
import { createGunzip, createGzip } from "node:zlib";
import { pipeline, Readable } from "node:stream";
import { AVATARS, roomId, searchText, videoId } from "@pqu/shared";
import { BSON, type Db, type Document } from "mongodb";
import { z } from "zod";

/** The first line of a file. Older files have none. */
const HEADER = "backup";
const VERSION = 1;
/** A full queue or playlist is far smaller. */
const MAX_LINE = 4_000_000;

const list = z.array(z.unknown());
/** What the app relies on. Anything else in a document is kept as it is. */
const SHAPES = {
  settings: z.looseObject({ _id: z.string() }),
  rooms: z.looseObject({
    _id: roomId,
    name: z.string().min(1),
    avatar: z.enum(AVATARS),
    pinAuth: z.looseObject({ salt: z.hex().length(32), hash: z.hex().length(64) }),
    createdAt: z.date(),
  }),
  room_queues: z.looseObject({
    _id: roomId,
    rev: z.number(),
    applied: list,
    items: z.array(z.looseObject({ queueId: z.string(), videoId })),
  }),
  room_players: z.looseObject({
    _id: roomId,
    expiresAt: z.date(),
    progress: z
      .looseObject({ queueId: z.string(), position: z.number(), playing: z.boolean() })
      .nullable(),
    progressAt: z.date(),
  }),
  library: z.looseObject({
    _id: z.string(),
    roomId,
    videoId,
    searchText: z.string(),
    sortTitle: z.string(),
    addedAt: z.date(),
    isFavorite: z.boolean(),
    lastPlayedAt: z.date().nullable(),
    // Older backups have none.
    plays: z.number().optional(),
    skips: z.number().optional(),
  }),
  playlists: z.looseObject({
    _id: z.string(),
    roomId,
    name: z.string(),
    videoIds: z.array(videoId),
    updatedAt: z.date(),
  }),
  // Last, so that a backup has the details of every video in the collections above.
  videos: z.looseObject({
    _id: videoId,
    title: z.string(),
    channelTitle: z.string(),
    // Older backups have none.
    channelPictureUrl: z.string().optional(),
    thumbnailUrl: z.string(),
    durationSec: z.number(),
    playable: z.boolean(),
    fetchedAt: z.date(),
  }),
};

/**
 * Left out: sign-ins, wrong tries, cached searches and usage counts. They are
 * worthless later, and people simply enter their PIN again.
 */
export type Collection = keyof typeof SHAPES;
export const COLLECTIONS = Object.keys(SHAPES) as Collection[];
/** What the admin page saves and restores: never the admin password (A8). */
export const ROOM_COLLECTIONS = COLLECTIONS.filter((name) => name !== "settings");

/** The file is at fault, not the server. */
export class BadBackup extends Error {}
const notOurs = () => new BadBackup("This is not a backup of this app.");
const damaged = () => new BadBackup("This backup is damaged.");

/** Reads the collections into a backup. */
export function writeBackup(
  db: Db,
  collections: readonly Collection[],
  onDocument: (collection: Collection) => void = () => {},
) {
  const line = (name: string, doc: Document) =>
    `${BSON.EJSON.stringify([name, doc], { relaxed: false })}\n`;
  async function* lines() {
    yield line(HEADER, { version: VERSION, madeAt: new Date() });
    for (const collection of collections) {
      for await (const doc of db.collection(collection).find()) {
        onDocument(collection);
        yield line(collection, doc);
      }
    }
  }
  const zipped = createGzip();
  // A problem reaches whoever reads the result.
  pipeline(Readable.from(lines()), zipped, () => {});
  return zipped;
}

export type BackupEntry =
  { collection: typeof HEADER; madeAt: Date } | { collection: Collection; doc: Document };

/** Checks and hands over a backup's documents one by one. Throws BadBackup. */
export async function* readBackup(file: Readable): AsyncGenerator<BackupEntry> {
  const unzipped = createGunzip();
  pipeline(file, unzipped, () => {});
  let isOurs = false;
  try {
    for await (const line of linesOf(unzipped)) {
      const entry = readLine(line, isOurs);
      isOurs = true;
      yield entry;
    }
  } catch (error) {
    // Zipped data that is broken, cut off, or not zipped at all.
    const code = String((error as NodeJS.ErrnoException).code);
    if (code.startsWith("Z_")) throw isOurs ? damaged() : notOurs();
    throw error;
  }
  if (!isOurs) throw notOurs();
}

async function* linesOf(stream: AsyncIterable<Buffer>) {
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of stream) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
    rest = lines.pop() ?? "";
    if (rest.length > MAX_LINE) throw notOurs();
    yield* lines;
  }
  if (rest) yield rest;
}

function readLine(line: string, isOurs: boolean): BackupEntry {
  let entry: unknown;
  try {
    entry = BSON.EJSON.parse(line);
  } catch {
    throw isOurs ? damaged() : notOurs();
  }
  const [name, doc] = Array.isArray(entry) ? (entry as unknown[]) : [];
  if (name === HEADER && !isOurs) {
    const header = z.object({ version: z.number(), madeAt: z.date() }).safeParse(doc);
    if (!header.success) throw notOurs();
    if (header.data.version > VERSION) {
      throw new BadBackup("This backup was made by a newer version of the app.");
    }
    return { collection: HEADER, madeAt: header.data.madeAt };
  }
  const collection = COLLECTIONS.find((known) => known === name);
  if (!collection) throw notOurs();
  if (!SHAPES[collection].safeParse(doc).success) throw damaged();
  const entryDoc = doc as Document;
  // Older backups have the punctuation in it.
  if (collection === "library") entryDoc.searchText = searchText(entryDoc.searchText);
  return { collection, doc: entryDoc };
}
