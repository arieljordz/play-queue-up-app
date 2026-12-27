import { expect, it } from "vitest";
import { formatTime } from "../src/ui/time";

it.each([
  [5, "0:05"],
  [754, "12:34"],
  [3600, "1:00:00"],
  [36_723, "10:12:03"],
])("shows %i seconds as %s", (seconds, text) => {
  expect(formatTime(seconds)).toBe(text);
});
