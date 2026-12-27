import type { z } from "zod";
import { AppError } from "../services/errors.js";

/** Checks what a browser sent. */
export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new AppError(400, "INVALID", result.error.issues[0]?.message ?? "Invalid request");
}
