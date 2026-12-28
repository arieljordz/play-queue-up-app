/** The biggest backup file the admin page takes. A real one is a few MB. */
export const MAX_BACKUP_BYTES = 60 * 1024 * 1024;
/** Carries the admin password, encoded for a header, next to a file. */
export const PASSWORD_HEADER = "x-admin-password";
/** What the admin types before everything is replaced (A8). */
export const RESTORE_WORD = "RESTORE";

/** videos: those in the libraries, once for each room that has them. */
export type BackupContents = { rooms: number; videos: number; playlists: number };

/** What a backup file holds, next to what the app holds now. */
export type BackupCheck = {
  /** When it was made, in milliseconds. Older files do not say. */
  file: BackupContents & { madeAt: number | null };
  now: BackupContents;
};
