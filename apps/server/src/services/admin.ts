import type { AdminStatus } from "@pqu/shared";
import type { Db } from "../db/db.js";
import type { Attempts } from "./attempts.js";
import { AppError } from "./errors.js";
import { hashSecret, sameText, secretMatches } from "./secrets.js";
import type { Sessions } from "./sessions.js";

export type Admin = ReturnType<typeof createAdmin>;

type Needs = { db: Db; sessions: Sessions; attempts: Attempts; setupCode: string | null };

export function createAdmin({ db, sessions, attempts, setupCode }: Needs) {
  const read = () => db.settings.findOne({ _id: "admin" });
  const alreadySet = () =>
    new AppError(409, "ALREADY_SET", "The admin password is already set. Sign in instead.");

  /** Checks the password. Returns the id of the stored one. */
  const check = async (password: string, address: string) => {
    const admin = await read();
    if (!admin) throw new AppError(409, "NOT_SET", "The admin password is not set yet");
    await attempts({
      key: "admin",
      address,
      matches: () => secretMatches(password, admin.auth),
      wrong: { code: "WRONG_PASSWORD", message: "Wrong password" },
    });
    return admin.auth.salt;
  };

  return {
    async status(token: string | undefined): Promise<AdminStatus> {
      const [admin, session] = await Promise.all([read(), sessions.findAdmin(token)]);
      return {
        configured: admin !== null,
        signedIn: session !== null,
        trusted: session?.trusted ?? false,
      };
    },

    /** Sets the first password, with the code from the server's settings. Signs in. */
    async setup({ code, password, address }: { code: string; password: string; address: string }) {
      if (await read()) throw alreadySet();
      if (!setupCode) {
        throw new AppError(403, "SETUP_OFF", "Set ADMIN_SETUP_CODE on the server first");
      }
      await attempts({
        key: "admin",
        address,
        matches: async () => sameText(code, setupCode),
        wrong: { code: "WRONG_CODE", message: "Wrong setup code" },
      });
      const auth = await hashSecret(password);
      // Inserts only when there is none, so of two at once only one is kept.
      const { upsertedCount } = await db.settings.updateOne(
        { _id: "admin" },
        { $setOnInsert: { auth } },
        { upsert: true },
      );
      if (upsertedCount === 0) throw alreadySet();
      return sessions.createForAdmin(auth.salt);
    },

    async signIn({ password, address }: { password: string; address: string }) {
      return sessions.createForAdmin(await check(password, address));
    },

    /** Asks for the password once more, before something that matters. */
    async confirm({ password, address }: { password: string; address: string }) {
      await check(password, address);
    },

    /** This device is no longer asked for the password (A6). Replaces its sign-in. */
    async trust(input: { password: string; address: string; token: string }) {
      const trusted = await sessions.createForTrusted(await check(input.password, input.address));
      await sessions.end(input.token);
      return trusted;
    },

    /** Asks again from the next time on. The device stays signed in as after the password. */
    async stopTrusting(token: string) {
      const session = await sessions.findAdmin(token);
      if (!session) throw new AppError(401, "ADMIN_REQUIRED", "Sign in as admin first");
      const normal = await sessions.createForAdmin(session.secretId);
      await sessions.end(token);
      return normal;
    },

    /** Signs out every admin device, then signs this one in again. */
    async changePassword(input: { current: string; password: string; address: string }) {
      await check(input.current, input.address);
      const auth = await hashSecret(input.password);
      await db.settings.updateOne({ _id: "admin" }, { $set: { auth } });
      await sessions.endAllAdmins();
      return sessions.createForAdmin(auth.salt);
    },
  };
}
