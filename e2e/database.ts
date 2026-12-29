// One throwaway MongoDB for all end-to-end tests. Never the one from .env.
import { MongoMemoryServer } from "mongodb-memory-server-core";

export default async function setup() {
  const mongo = await MongoMemoryServer.create({ binary: { version: "8.0.40" } });
  process.env.E2E_MONGO_URI = mongo.getUri();
  return async () => void (await mongo.stop());
}
