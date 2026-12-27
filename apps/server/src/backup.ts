// Saves the database to a file, and puts such a file into another, empty database.
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import { BSON, MongoClient, type Document } from "mongodb";

/**
 * Left out: sign-ins, wrong tries, cached searches and usage counts. They are
 * worthless later, and people simply enter their PIN again.
 */
const COLLECTIONS = [
  "settings",
  "rooms",
  "room_queues",
  "room_players",
  "library",
  "playlists",
  "videos",
];
const BATCH = 1000;

export type Counts = Record<string, number>;

async function withDb<T>(uri: string, name: string, work: (db: Database) => Promise<T>) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    return await work(client.db(name));
  } finally {
    await client.close();
  }
}
type Database = ReturnType<MongoClient["db"]>;

/** Writes every document as one line: the collection's name, then the document. */
export async function backUp(uri: string, name: string, file: string): Promise<Counts> {
  return withDb(uri, name, async (db) => {
    const counts: Counts = {};
    async function* lines() {
      for (const collection of COLLECTIONS) {
        counts[collection] = 0;
        for await (const doc of db.collection(collection).find()) {
          counts[collection] += 1;
          yield `${BSON.EJSON.stringify([collection, doc], { relaxed: false })}\n`;
        }
      }
    }
    await mkdir(path.dirname(file), { recursive: true });
    // An interrupted backup never looks like a finished one.
    const unfinished = `${file}.unfinished`;
    await pipeline(Readable.from(lines()), createGzip(), createWriteStream(unfinished));
    await rename(unfinished, file);
    return counts;
  });
}

/** Refuses a database that has anything in it, so it can never overwrite one. */
export async function restore(file: string, uri: string, name: string): Promise<Counts> {
  return withDb(uri, name, async (db) => {
    const there = await db.listCollections({}, { nameOnly: true }).toArray();
    if (there.length > 0) {
      throw new Error(`The database "${name}" is not empty. Choose a name that is not in use.`);
    }
    const counts: Counts = {};
    let batch: Document[] = [];
    let current = "";
    const flush = async () => {
      if (batch.length > 0) await db.collection(current).insertMany(batch);
      counts[current] = (counts[current] ?? 0) + batch.length;
      batch = [];
    };
    // Errors of the file reach the loop through the unzipping stream.
    const input = createReadStream(file);
    const unzipped = createGunzip();
    input.on("error", (error) => unzipped.destroy(error));
    for await (const line of createInterface({ input: input.pipe(unzipped) })) {
      const [collection, doc] = BSON.EJSON.parse(line, { relaxed: false }) as [string, Document];
      if (!COLLECTIONS.includes(collection)) throw new Error("This is not a backup of this app.");
      if (collection !== current || batch.length === BATCH) {
        if (current) await flush();
        current = collection;
      }
      batch.push(doc);
    }
    if (current) await flush();
    return counts;
  });
}
