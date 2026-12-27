/** To put an item at a place (0 is first): the key it goes in front of, or null at the end. */
export const beforeAt = (keys: string[], key: string, place: number) =>
  keys.filter((other) => other !== key)[place] ?? null;
