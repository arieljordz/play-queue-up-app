import { QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { queryClient } from "../src/app/api";
import { roomsQuery, sessionQuery } from "../src/app/queries";
import { askAgain, readTrouble } from "../src/app/serverState";

type Answer = () => Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const rooms: Answer = async () => json({ rooms: [] });
const session: Answer = async () => json({ room: null });
const after = (ms: number, answer: Answer) => () =>
  new Promise<Response>((done) => setTimeout(() => done(answer()), ms));
const refuse =
  (status: number, code: string): Answer =>
  async () =>
    json({ error: { code, message: "No" } }, status);
const noConnection: Answer = () => Promise.reject(new TypeError("Failed to fetch"));
const hostingPage: Answer = async () => new Response("<html>Bad gateway</html>", { status: 502 });

let answers: Record<string, Answer>;
const ask = vi.fn((path: string) => answers[path]!());
const asked = (path: string) => ask.mock.calls.filter(([called]) => called === path).length;
let stops: (() => void)[] = [];
/** Puts the first screen's questions on the screen. */
function open() {
  stops = [
    new QueryObserver(queryClient, roomsQuery).subscribe(() => {}),
    new QueryObserver(queryClient, sessionQuery).subscribe(() => {}),
  ];
}
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", ask);
  ask.mockClear();
  answers = { "/api/rooms": rooms, "/api/session": session };
});
afterEach(async () => {
  stops.forEach((stop) => stop());
  await pass(60_000);
  queryClient.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("says nothing when the server answers in time", async () => {
  answers["/api/rooms"] = after(3900, rooms);
  open();
  await pass(3899);
  expect(readTrouble()).toBeNull();
  await pass(1000);
  expect(readTrouble()).toBeNull();
});

it("stays slow until every question has its answer", async () => {
  answers["/api/rooms"] = after(30_000, rooms);
  answers["/api/session"] = after(6000, session);
  open();
  await pass(4100);
  expect(readTrouble()).toBe("slow");
  await pass(3000);
  expect(queryClient.getQueryData(sessionQuery.queryKey)).toBeNull();
  expect(readTrouble()).toBe("slow");
  await pass(23_000);
  expect(readTrouble()).toBeNull();
});

it("keeps saying that one question fails when another is answered", async () => {
  answers["/api/rooms"] = noConnection;
  answers["/api/session"] = after(500, session);
  open();
  await pass(600);
  expect(queryClient.getQueryData(sessionQuery.queryKey)).toBeNull();
  expect(readTrouble()).toBe("unreachable");
});

it.each([
  ["no connection", noConnection],
  ["a page of the hosting", hostingPage],
])("continues by itself after %s", async (_name, answer) => {
  answers["/api/rooms"] = answer;
  open();
  await pass(100);
  expect(readTrouble()).toBe("unreachable");
  answers["/api/rooms"] = rooms;
  await pass(1000);
  expect(readTrouble()).toBeNull();
  expect(queryClient.getQueryData(roomsQuery.queryKey)).toEqual([]);
});

it.each([
  [401, "ROOM_REQUIRED"],
  [404, "NOT_FOUND"],
])("does not ask again after a %i from the server", async (status, code) => {
  answers["/api/session"] = refuse(status, code);
  open();
  await pass(60_000);
  expect(readTrouble()).toBeNull();
  expect(asked("/api/session")).toBe(1);
});

it("asks a server with a problem of its own only a few times", async () => {
  answers["/api/session"] = refuse(500, "SERVER_ERROR");
  open();
  await pass(100_000);
  expect(readTrouble()).toBeNull();
  expect(asked("/api/session")).toBe(4);
});

it("stops after the last try, until asked again", async () => {
  answers = { "/api/rooms": noConnection, "/api/session": noConnection };
  open();
  await pass(70_000);
  expect(readTrouble()).toBe("unreachable");
  await pass(30_000);
  expect(readTrouble()).toBe("stopped");
  expect(asked("/api/rooms")).toBe(13);

  answers = { "/api/rooms": rooms, "/api/session": session };
  await askAgain();
  expect(readTrouble()).toBeNull();
  expect(asked("/api/rooms")).toBe(14);
  expect(asked("/api/session")).toBe(14);
});

it("forgets a question that left the screen", async () => {
  answers["/api/rooms"] = noConnection;
  open();
  await pass(100);
  stops.forEach((stop) => stop());
  await pass(10_000);
  expect(readTrouble()).toBeNull();
});
