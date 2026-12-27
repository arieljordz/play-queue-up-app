import { describe, expect, it } from "vitest";
import { trialPing } from "@pqu/shared";

describe("trialPing", () => {
  it("accepts an id and a counter", () => {
    expect(trialPing.safeParse({ deviceId: "a1b2", seq: 1 }).success).toBe(true);
  });
  it.each([
    { deviceId: "hello world", seq: 1 },
    { deviceId: "a1b2", seq: 0 },
    { deviceId: "a1b2" },
    null,
  ])("refuses %j", (value) => {
    expect(trialPing.safeParse(value).success).toBe(false);
  });
});
