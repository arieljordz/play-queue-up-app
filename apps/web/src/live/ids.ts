const LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";

/** A random id. crypto.randomUUID is missing on pages without https, such as a local test. */
export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => LETTERS[byte % LETTERS.length]).join("");
}
