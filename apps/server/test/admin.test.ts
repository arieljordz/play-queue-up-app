import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ADMIN_PASSWORD, SETUP_CODE, startTestServer, type Browser } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
beforeEach(async () => void (server = await startTestServer()));
afterEach(() => server.stop());

describe("the first admin password", () => {
  it("needs the setup code, and signs in", async () => {
    const admin = server.browser();
    const wrong = await admin.send("POST", "/admin/setup", { code: "x", password: ADMIN_PASSWORD });
    expect(wrong).toMatchObject({ status: 401, body: { error: { code: "WRONG_CODE" } } });
    expect((await admin.send("GET", "/admin/session")).body).toEqual({
      configured: false,
      signedIn: false,
      trusted: false,
    });
    expect((await admin.setUpAdmin()).status).toBe(204);
    expect((await admin.send("GET", "/admin/session")).body).toEqual({
      configured: true,
      signedIn: true,
      trusted: false,
    });
  });

  it("can be set only once, also when two try together", async () => {
    const answers = await Promise.all([1, 2, 3].map(() => server.browser().setUpAdmin()));
    expect(answers.map((a) => a.status).sort()).toEqual([204, 409, 409]);
  });

  it("must be long enough", async () => {
    const body = { code: SETUP_CODE, password: "short" };
    expect((await server.browser().send("POST", "/admin/setup", body)).status).toBe(400);
  });

  it("cannot be set without a code on the server", async () => {
    const closed = await startTestServer({ adminSetupCode: null });
    expect((await closed.browser().setUpAdmin()).body.error.code).toBe("SETUP_OFF");
    await closed.stop();
  });
});

describe("a device that is not asked for the password (A6)", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const status = async (by: Browser) => (await by.send("GET", "/admin/session")).body;
  const trust = (by: Browser, password = ADMIN_PASSWORD) =>
    by.send("PUT", "/admin/trust", { password });
  let admin: Browser;
  beforeEach(async () => {
    admin = server.browser();
    await admin.setUpAdmin();
  });

  it("needs the password to begin with", async () => {
    const wrong = await trust(admin, "wrong");
    expect([wrong.status, wrong.body.error.code]).toEqual([401, "WRONG_PASSWORD"]);
    expect((await status(admin)).trusted).toBe(false);
    // Not without being signed in, even with the password.
    expect((await trust(server.browser())).body.error.code).toBe("ADMIN_REQUIRED");
    expect((await server.browser().send("DELETE", "/admin/trust")).status).toBe(401);
  });

  it("stays signed in after leaving, and other devices do not", async () => {
    const before = new Map(admin.cookies);
    expect((await trust(admin)).status).toBe(204);
    await admin.send("DELETE", "/admin/session");
    expect(await status(admin)).toEqual({ configured: true, signedIn: true, trusted: true });
    expect((await admin.send("POST", "/rooms", {})).status).toBe(400); // Allowed, but empty.
    expect((await status(server.browser())).signedIn).toBe(false);
    // The sign-in from before was replaced.
    admin.cookies = before;
    expect((await status(admin)).signedIn).toBe(false);
  });

  it("is asked again 30 days after it was last used", async () => {
    await trust(admin);
    const expires = async () => (await server.db.sessions.findOne({}))!.expiresAt.getTime();
    const leave = (ms: number) =>
      server.db.sessions.updateMany({}, { $set: { expiresAt: new Date(Date.now() + ms) } });
    await leave(DAY);
    await status(admin);
    expect(await expires()).toBeGreaterThan(Date.now() + 29 * DAY);
    await leave(-1);
    expect((await status(admin)).signedIn).toBe(false);
  });

  it("can be asked again, and stays signed in until it leaves", async () => {
    await trust(admin);
    const before = new Map(admin.cookies);
    expect((await admin.send("DELETE", "/admin/trust")).status).toBe(204);
    expect(await status(admin)).toEqual({ configured: true, signedIn: true, trusted: false });
    const session = await server.db.sessions.findOne({});
    expect(session!.expiresAt.getTime()).toBeLessThan(Date.now() + DAY);
    await admin.send("DELETE", "/admin/session");
    expect((await status(admin)).signedIn).toBe(false);
    admin.cookies = before;
    expect((await status(admin)).signedIn).toBe(false);
  });

  it("is asked again after the password changes, on every device", async () => {
    const other = server.browser();
    await other.send("POST", "/admin/session", { password: ADMIN_PASSWORD });
    await Promise.all([trust(admin), trust(other)]);
    const change = (current: string) =>
      admin.send("PUT", "/admin/password", { current, password: "another-password" });
    expect((await change("wrong")).status).toBe(401);
    expect((await change(ADMIN_PASSWORD)).status).toBe(204);
    expect(await status(admin)).toEqual({ configured: true, signedIn: true, trusted: false });
    expect((await status(other)).signedIn).toBe(false);
  });
});

describe("the admin sign-in", () => {
  it("locks after five wrong passwords, also for the right one", async () => {
    await server.browser().setUpAdmin();
    const signIn = (password: string, address: string) =>
      server.browser(address).send("POST", "/admin/session", { password });
    for (let i = 1; i <= 5; i += 1) await signIn("wrong", `10.0.1.${i}`);
    expect((await signIn(ADMIN_PASSWORD, "10.0.1.9")).body.error.code).toBe("LOCKED");
  });

  it("ends when signing out, and after an hour", async () => {
    const admin = server.browser();
    await admin.setUpAdmin();
    const cookies = new Map(admin.cookies);
    await admin.send("DELETE", "/admin/session");
    admin.cookies = cookies;
    expect((await admin.send("POST", "/rooms", {})).status).toBe(401);

    await admin.send("POST", "/admin/session", { password: ADMIN_PASSWORD });
    await server.db.sessions.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1) } });
    expect((await admin.send("POST", "/rooms", {})).status).toBe(401);
  });

  it("ends on the other devices when the password changes", async () => {
    const [admin, other] = [server.browser(), server.browser()];
    await admin.setUpAdmin();
    await other.send("POST", "/admin/session", { password: ADMIN_PASSWORD });
    const change = (current: string) =>
      admin.send("PUT", "/admin/password", { current, password: "another-password" });
    expect((await change("wrong")).status).toBe(401);
    expect((await change(ADMIN_PASSWORD)).status).toBe(204);
    expect((await admin.send("GET", "/admin/session")).body.signedIn).toBe(true);
    expect((await other.send("GET", "/admin/session")).body.signedIn).toBe(false);
  });

  it("is needed for every change to rooms, also when signed in to a room", async () => {
    const admin = server.browser();
    await admin.setUpAdmin();
    const room = await admin.createRoom();
    const guest = server.browser();
    await guest.enter(room.id);
    const answers = await Promise.all([
      guest.send("POST", "/rooms", { name: "x", avatar: "star", pin: "1234" }),
      guest.send("PATCH", `/rooms/${room.id}`, { name: "x" }),
      guest.send("DELETE", `/rooms/${room.id}`),
      guest.send("PUT", "/admin/password", {}),
    ]);
    expect(answers.map((a) => a.status)).toEqual([401, 401, 401, 401]);
  });
});
