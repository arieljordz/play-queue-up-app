export const ROOM_COOKIE = "pqu_room";
export const ADMIN_COOKIE = "pqu_admin";

/** One cookie from a request's Cookie header. */
export function readCookie(header: string | undefined, name: string) {
  for (const part of header?.split(";") ?? []) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim() || undefined;
  }
  return undefined;
}
