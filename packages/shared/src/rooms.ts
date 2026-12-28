import { z } from "zod";

export const MAX_ROOMS = 20;
export const MAX_ROOM_NAME = 30;
export const MIN_PASSWORD = 8;

export const AVATARS = [
  "microphone",
  "guitar",
  "piano",
  "drum",
  "headphones",
  "trumpet",
  "popcorn",
  "sofa",
  "star",
  "rocket",
  "cat",
  "panda",
] as const;

export const roomId = z.string().regex(/^[0-9a-f]{16}$/);
export const PIN_LENGTH = 4;
export const pin = z.string().regex(new RegExp(`^\\d{${PIN_LENGTH}}$`), `Use ${PIN_LENGTH} digits`);
const roomName = z
  .string()
  .trim()
  .min(1, "Give the room a name")
  .max(MAX_ROOM_NAME, `Use up to ${MAX_ROOM_NAME} characters`);
const avatar = z.enum(AVATARS, "Choose an avatar");
const newPassword = z
  .string()
  .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`)
  .max(100, "Use up to 100 characters");
// What is checked against a stored hash: only its length matters here.
const anyPassword = z.string().min(1, "Enter the password").max(200);

export const enterRoomInput = z.object({ roomId, pin });
export const createRoomInput = z.object({ name: roomName, avatar, pin });
export const updateRoomInput = z.object({
  name: roomName.optional(),
  avatar: avatar.optional(),
  pin: pin.optional(),
});
export const adminSetupInput = z.object({
  code: z.string().min(1, "Enter the setup code").max(200),
  password: newPassword,
});
export const adminSignInInput = z.object({ password: anyPassword });
export const changePasswordInput = z.object({ current: anyPassword, password: newPassword });

export type CreateRoomInput = z.infer<typeof createRoomInput>;
export type UpdateRoomInput = z.infer<typeof updateRoomInput>;

export type Avatar = (typeof AVATARS)[number];
export type Room = { id: string; name: string; avatar: Avatar };
export type RoomWithDevices = Room & { devices: number };
export type AdminStatus = {
  configured: boolean;
  signedIn: boolean;
  /** This device opens the admin page without the password (A6). */
  trusted: boolean;
};

export type ErrorCode =
  | "INVALID"
  | "NOT_FOUND"
  | "WRONG_PIN"
  | "WRONG_PASSWORD"
  | "WRONG_CODE"
  | "LOCKED"
  | "ADMIN_REQUIRED"
  | "ROOM_REQUIRED"
  | "ALREADY_SET"
  | "NOT_SET"
  | "SETUP_OFF"
  | "TOO_MANY_ROOMS"
  /** No searches left today. */
  | "SEARCH_LIMIT"
  /** YouTube did not answer, or refused. */
  | "YOUTUBE"
  /** Nothing can be changed while a backup is being restored. */
  | "RESTORING"
  | "SERVER_ERROR";
export type ErrorBody = {
  error: { code: ErrorCode; message: string; attemptsLeft?: number; retryAfterMs?: number };
};
