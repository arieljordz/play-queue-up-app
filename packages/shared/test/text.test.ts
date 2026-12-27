import { withWord } from "@pqu/shared";
import { expect, it } from "vitest";

it.each([
  ["queen", "queen karaoke"],
  ["  queen  ", "queen karaoke"],
  ["queen karaoke", "queen karaoke"],
  ["Karaoke queen", "Karaoke queen"],
  ["KARAOKÉ queen", "KARAOKÉ queen"],
  ["karaokeland", "karaokeland karaoke"], // Only part of a word.
])("adds the word to “%s” unless it is there (F9)", (typed, expected) => {
  expect(withWord(typed, "karaoke")).toBe(expected);
});
