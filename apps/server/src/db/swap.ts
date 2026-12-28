// Replaces whole collections by ones that were loaded beside them. Once every one is
// loaded, a mark is left, so that a swap that was interrupted is finished later.
import { MongoServerError, type Db, type Document } from "mongodb";

const BESIDE = "restore_";
const READY = `${BESIDE}ready`;
const GONE = 26;

const waiting = async (db: Db) =>
  (await db.listCollections({}, { nameOnly: true }).toArray())
    .map(({ name }) => name)
    .filter((name) => name.startsWith(BESIDE) && name !== READY);

/** Makes empty collections beside those with these names. */
export async function startBeside(db: Db, names: readonly string[]) {
  await finishSwap(db);
  await dropBeside(db);
  for (const name of names) await db.createCollection(BESIDE + name);
}
export const addBeside = (db: Db, name: string, docs: Document[]) =>
  db.collection(BESIDE + name).insertMany(docs);
export async function dropBeside(db: Db) {
  for (const name of await waiting(db)) await db.collection(name).drop();
}

/** From here on the swap happens, also if the server stops now. */
export const markReady = (db: Db) =>
  db.collection(READY).insertOne({ at: new Date() }, { writeConcern: { w: "majority" } });

/** Swaps in what is ready, if anything is, and ends every sign-in to a room. */
export async function finishSwap(db: Db) {
  if (!(await db.collection(READY).findOne())) return;
  for (const name of await waiting(db)) {
    try {
      await db.renameCollection(name, name.slice(BESIDE.length), { dropTarget: true });
    } catch (error) {
      // Another server that is starting did it just now.
      if (!(error instanceof MongoServerError && error.code === GONE)) throw error;
    }
  }
  await db.collection("sessions").deleteMany({ kind: "room" });
  await db.collection(READY).drop();
}
