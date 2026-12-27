import type { Room } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { outcome, startTestServer, type Browser, type Client } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
let admin: Browser;
let room: Room;

beforeEach(async () => {
  server = await startTestServer();
  admin = server.browser();
  await admin.setUpAdmin();
  room = await admin.createRoom();
});
afterEach(() => server.stop());

const closed = (client: Client) =>
  new Promise<string>((resolve) => client.once("room:closed", resolve));
const ended = (client: Client) =>
  new Promise<void>((resolve) => client.once("disconnect", () => resolve()));

describe("connected devices", () => {
  it("need a sign-in", async () => {
    expect(await outcome(server.browser().connect())).toBe("SIGNED_OUT");
  });

  it("are counted once per sign-in, whatever the number of tabs", async () => {
    const [phone, tv] = [server.browser(), server.browser()];
    await phone.enter(room.id);
    await tv.enter(room.id);
    const tabs = [phone.connect(), phone.connect(), tv.connect()];
    const counted = new Promise<void>((resolve) =>
      tabs[0]!.on("room:devices", (count) => count === 2 && resolve()),
    );
    await Promise.all(tabs.map(outcome));
    await counted;
    expect((await admin.send("GET", "/rooms")).body.rooms[0].devices).toBe(2);
  });

  it("hear about a new name", async () => {
    const guest = server.browser();
    await guest.enter(room.id);
    const client = guest.connect();
    const updated = new Promise((resolve) => client.once("room:updated", resolve));
    await outcome(client);
    await admin.send("PATCH", `/rooms/${room.id}`, { name: "Garage" });
    expect(await updated).toEqual({ ...room, name: "Garage" });
  });

  it("are signed out at once by a new PIN, in this room only", async () => {
    const kitchen = await admin.createRoom("1234", "Kitchen");
    const [guest, cook] = [server.browser(), server.browser()];
    await guest.enter(room.id);
    await cook.enter(kitchen.id);
    const [client, cookClient] = [guest.connect(), cook.connect()];
    const reason = closed(client);
    const end = ended(client);
    await Promise.all([outcome(client), outcome(cookClient)]);
    await admin.send("PATCH", `/rooms/${room.id}`, { pin: "5678" });
    expect(await reason).toBe("pin-changed");
    await end;
    expect((await guest.send("GET", "/session")).body).toEqual({ room: null });
    expect(await outcome(guest.connect())).toBe("SIGNED_OUT");
    expect(cookClient.connected).toBe(true);
    expect((await guest.enter(room.id)).status).toBe(401);
    expect((await guest.enter(room.id, "5678")).status).toBe(200);
  });

  it("are signed out at once when the room is deleted", async () => {
    const guest = server.browser();
    await guest.enter(room.id);
    const client = guest.connect();
    const reason = closed(client);
    await outcome(client);
    expect((await admin.send("DELETE", `/rooms/${room.id}`)).status).toBe(204);
    expect(await reason).toBe("deleted");
    expect((await guest.send("GET", "/session")).body).toEqual({ room: null });
    expect(await server.db.sessions.countDocuments({ kind: "room" })).toBe(0);
  });

  it("are disconnected in every tab when leaving, or entering another room", async () => {
    const kitchen = await admin.createRoom("1234", "Kitchen");
    const guest = server.browser();
    await guest.enter(room.id);
    const first = guest.connect();
    const firstEnd = ended(first);
    await outcome(first);
    await guest.enter(kitchen.id);
    await firstEnd;
    const second = guest.connect();
    const secondEnd = ended(second);
    await outcome(second);
    await guest.send("DELETE", "/session");
    await secondEnd;
  });
});
