import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ADMIN_PASSWORD, SETUP_CODE, startTestServer } from "./helpers.js";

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
    });
    expect((await admin.setUpAdmin()).status).toBe(204);
    expect((await admin.send("GET", "/admin/session")).body).toEqual({
      configured: true,
      signedIn: true,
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
