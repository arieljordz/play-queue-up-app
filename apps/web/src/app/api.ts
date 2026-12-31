import type { ErrorBody, ErrorCode } from "@pqu/shared";
import { MutationCache, QueryClient } from "@tanstack/react-query";

/** An error with a message to show. */
export class ApiError extends Error {
  constructor(
    /** NOT_READY: the hosting answered, not the server. */
    readonly code: ErrorCode | "OFFLINE" | "NOT_READY",
    message: string,
    readonly attemptsLeft?: number,
  ) {
    super(message);
  }
}

const offline = () => new ApiError("OFFLINE", "Could not reach the server. Check your connection.");

export async function api<T = void>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const json = { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  return answerOf<T>(
    await request(path, { method, signal: signal ?? null, ...(body !== undefined && json) }),
  );
}

/** Sends a file as it is. */
export async function sendFile<T = void>(
  path: string,
  file: Blob,
  headers: Record<string, string> = {},
): Promise<T> {
  const type = { "Content-Type": "application/octet-stream" };
  return answerOf<T>(
    await request(path, { method: "POST", headers: { ...type, ...headers }, body: file }),
  );
}

/** Asks for a file. */
export async function fetchFile(path: string, body: unknown): Promise<Blob> {
  const res = await request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return answerOf<never>(res);
  // It fails when the file breaks off.
  return res.blob().catch(() => {
    throw offline();
  });
}

async function request(path: string, options: RequestInit) {
  try {
    return await fetch(`/api${path}`, options);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw offline();
  }
}

async function answerOf<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  // While the service starts or restarts, the hosting may answer with a page of its own.
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data as T;
  const error = (data as ErrorBody | null)?.error;
  throw new ApiError(
    error?.code ?? "NOT_READY",
    error?.message ?? "The server is not ready yet. Try again in a moment.",
    error?.attemptsLeft,
  );
}

export const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      // Someone else changed things meanwhile: show how they are now.
      if (["ADMIN_REQUIRED", "ALREADY_SET", "NOT_SET"].includes(error.code)) {
        void queryClient.invalidateQueries({ queryKey: ["admin"] });
      }
      if (error.code === "ROOM_REQUIRED") {
        void queryClient.invalidateQueries({ queryKey: ["session"] });
      }
      if (error.code === "NOT_FOUND") void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  }),
});
