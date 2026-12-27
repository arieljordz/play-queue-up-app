// One throwaway MongoDB for all test files. Never the one from .env.
import { MongoMemoryServer } from "mongodb-memory-server-core";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    mongoUri: string;
  }
}

export default async function setup(project: TestProject) {
  const mongo = await MongoMemoryServer.create({ binary: { version: "8.0.40" } });
  project.provide("mongoUri", mongo.getUri());
  return () => mongo.stop();
}
