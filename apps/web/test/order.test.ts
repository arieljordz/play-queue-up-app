import { applyAction, EMPTY_QUEUE } from "@pqu/shared";
import { describe, expect, it } from "vitest";
import { beforeAt } from "../src/ui/order";

describe("moving without dragging (T4)", () => {
  const ids = ["playing", "a", "b", "c", "d"].map((name) => name.padStart(12, "0"));
  const queue = {
    ...EMPTY_QUEUE,
    items: ids.map((queueId) => ({ queueId, videoId: "aaaaaaaaaa1" })),
  };
  const next = ids.slice(1);

  it.each([
    ["up", 1, "acbd"],
    ["down", 3, "abdc"],
    ["to the front", 0, "cabd"],
    ["to the end", 3, "abdc"],
    ["nowhere", 2, "abcd"],
  ])("moves the third one %s", (_name, place, expected) => {
    const queueId = ids[3]!;
    const beforeId = beforeAt(next, queueId, place);
    const { items } = applyAction(queue, { type: "queue.move", queueId, beforeId });
    expect(items[0]!.queueId).toBe(ids[0]);
    expect(
      items
        .slice(1)
        .map((item) => item.queueId.at(-1))
        .join(""),
    ).toBe(expected);
  });
});
