// npm run backup
// npm run restore -- <file> <name of a new database>
import path from "node:path";
import { backUp, restore, type Counts } from "./backup.js";
import { readConfig } from "./config.js";

const { mongoUri, mongoDb } = readConfig(process.env);
const [command, file, target] = process.argv.slice(2);
const root = process.env.INIT_CWD ?? process.cwd();
const show = (counts: Counts) =>
  Object.entries(counts).forEach(([name, count]) => console.log(`  ${name}: ${count}`));

try {
  if (command === "backup") {
    const time = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
    const to = path.join(root, "backups", `${mongoDb}-${time}.jsonl.gz`);
    const counts = await backUp(mongoUri, mongoDb, to);
    console.log(`Saved "${mongoDb}" to ${to}`);
    show(counts);
    console.log("Keep the file private: it contains the hashed PINs and admin password.");
  } else if (command === "restore" && file && target) {
    const counts = await restore(path.resolve(root, file), mongoUri, target);
    console.log(`Restored into the new database "${target}"`);
    show(counts);
    console.log(`To use it, set MONGODB_DB to ${target}, here and on Render.`);
  } else {
    console.log("Use: npm run restore -- <file> <name of a new database>");
    process.exitCode = 1;
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
