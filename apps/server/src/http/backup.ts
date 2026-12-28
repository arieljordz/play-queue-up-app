import { pipeline } from "node:stream/promises";
import { adminSignInInput, MAX_BACKUP_BYTES, PASSWORD_HEADER } from "@pqu/shared";
import express, { Router, type Request, type RequestHandler } from "express";
import type { Admin } from "../services/admin.js";
import type { Backups } from "../services/backups.js";
import { AppError } from "../services/errors.js";
import { parse } from "./parse.js";

type Needs = {
  adminOnly: RequestHandler;
  addressOf: (req: Request) => string;
  admin: Admin;
  backups: Backups;
};

/** Backup and restore (A8). Both ask for the password, also on a trusted device. */
export function createBackupApi({ adminOnly, addressOf, admin, backups }: Needs) {
  const api = Router();
  const file = express.raw({ type: () => true, limit: MAX_BACKUP_BYTES });
  const fileOf = (req: Request): Buffer => {
    if (Buffer.isBuffer(req.body) && req.body.length > 0) return req.body;
    throw new AppError(400, "INVALID", "Choose a backup file");
  };
  const confirm = (req: Request, input: unknown) =>
    admin.confirm({ ...parse(adminSignInInput, input), address: addressOf(req) });

  api.post("/admin/backup", adminOnly, express.json({ limit: "20kb" }), async (req, res) => {
    await confirm(req, req.body);
    res.set("Content-Type", "application/gzip");
    // One that fails halfway breaks off, so the browser does not take it for complete.
    await pipeline(backups.save(), res);
  });
  api.post("/admin/backup/check", adminOnly, file, async (req, res) => {
    res.json(await backups.check(fileOf(req)));
  });
  api.post("/admin/restore", adminOnly, file, async (req, res) => {
    await confirm(req, { password: passwordOf(req) });
    await backups.restore(fileOf(req));
    res.status(204).end();
  });
  return api;
}

function passwordOf(req: Request) {
  try {
    return decodeURIComponent(req.get(PASSWORD_HEADER) ?? "");
  } catch {
    return "";
  }
}
