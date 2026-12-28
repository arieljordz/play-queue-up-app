// Saves the database to a file, and puts such a file into another, empty database.
import { createReadStream, createWriteStream } from "node:fs";
import { access, mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { MongoClient, type Document } from "mongodb";
import { COLLECTIONS, readBackup, writeBackup } from "./backupFile.js";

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

/** Saves everything, also the admin password. */
export async function backUp(uri: string, name: string, file: string): Promise<Counts> {
  return withDb(uri, name, async (db) => {
    const counts: Counts = Object.fromEntries(COLLECTIONS.map((collection) => [collection, 0]));
    await mkdir(path.dirname(file), { recursive: true });
    // An interrupted backup never looks like a finished one.
    const unfinished = `${file}.unfinished`;
    await pipeline(
      writeBackup(db, COLLECTIONS, (collection) => (counts[collection]! += 1)),
      createWriteStream(unfinished),
    );
    await rename(unfinished, file);
    return counts;
  });
}

/** Refuses a database that has anything in it, so it can never overwrite one. */
export async function restore(file: string, uri: string, name: string): Promise<Counts> {
  await access(file);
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
    for await (const entry of readBackup(createReadStream(file))) {
      if (entry.collection === "backup") continue;
      if (entry.collection !== current || batch.length === BATCH) {
        if (current) await flush();
        current = entry.collection;
      }
      batch.push(entry.doc);
    }
    if (current) await flush();
    return counts;
  });
}
