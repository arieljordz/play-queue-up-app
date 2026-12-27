import { describe, expect, it } from "vitest";
import { formatLong, formatTime } from "../src/ui/time";

it.each([
  [5, "0:05"],
  [754, "12:34"],
  [3600, "1:00:00"],
  [36_723, "10:12:03"],
])("shows %i seconds as %s", (seconds, text) => {
  expect(formatTime(seconds)).toBe(text);
});

describe("the length of a list", () => {
  it.each([
    [20, "1 min"],
    [59 * 60, "59 min"],
    [3600, "1 h"],
    [3599, "1 h"],
    [4 * 3600 + 5 * 60, "4 h 5 min"],
  ])("says %i seconds as %s", (seconds, text) => {
    expect(formatLong(seconds)).toBe(text);
  });
});
