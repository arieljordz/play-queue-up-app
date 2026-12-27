import { create } from "zustand";

type Trouble = "slow" | "unreachable" | null;

/** How the first questions of a visit are going. */
export const useServerState = create<{ trouble: Trouble }>(() => ({ trouble: null }));
const set = (trouble: Trouble) => useServerState.setState({ trouble });

const SLOW_MS = 4000;

/**
 * Notices a server that does not answer. The free hosting stops it when nobody
 * uses it, and starting takes a while.
 */
export async function watchServer<T>(ask: Promise<T>): Promise<T> {
  const timer = setTimeout(() => set("slow"), SLOW_MS);
  try {
    const answer = await ask;
    set(null);
    return answer;
  } catch (error) {
    set("unreachable");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** Keeps asking for more than a minute. */
export const UNTIL_AWAKE = {
  retry: 12,
  retryDelay: (count: number) => Math.min(1000 * 2 ** count, 8000),
} as const;
