import type { ErrorBody, ErrorCode } from "@pqu/shared";
import { MutationCache, QueryClient } from "@tanstack/react-query";

/** An error with a message to show. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | "OFFLINE",
    message: string,
    readonly attemptsLeft?: number,
  ) {
    super(message);
  }
}

export async function api<T = void>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal: signal ?? null,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("OFFLINE", "Could not reach the server. Check your connection.");
  }
  if (res.status === 204) return undefined as T;
  // While the service starts or restarts, the hosting may answer with a page of its own.
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data as T;
  const error = (data as ErrorBody | null)?.error;
  throw new ApiError(
    error?.code ?? "SERVER_ERROR",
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
