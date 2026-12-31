import { notifyManager, type Query } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { ApiError, queryClient } from "./api";

/** "stopped": it was asked many times, and is not asked again by itself. */
type Trouble = "slow" | "unreachable" | "stopped" | null;

const SLOW_MS = 4000;

/** How many questions have waited long for their answer. */
const useSlow = create<{ count: number }>(() => ({ count: 0 }));
const addSlow = (change: number) => useSlow.setState(({ count }) => ({ count: count + change }));

/**
 * Notices a server that does not answer. The free hosting stops it when nobody
 * uses it, and starting takes a while.
 */
export async function watchServer<T>(ask: Promise<T>): Promise<T> {
  let isSlow = false;
  const timer = setTimeout(() => {
    isSlow = true;
    addSlow(1);
  }, SLOW_MS);
  try {
    return await ask;
  } finally {
    clearTimeout(timer);
    if (isSlow) addSlow(-1);
  }
}

/** Not for an error the server itself sent: then it is awake. */
export const isUnreachable = (error: unknown) =>
  error instanceof ApiError && (error.code === "OFFLINE" || error.code === "NOT_READY");

/** Keeps asking for more than a minute, but only a server that does not answer. */
export const UNTIL_AWAKE = {
  meta: { untilAwake: true },
  retry: (count: number, error: Error) => {
    if (isUnreachable(error)) return count < 12;
    const isRefused = error instanceof ApiError && error.code !== "SERVER_ERROR";
    return !isRefused && count < 3;
  },
  retryDelay: (count: number) => Math.min(1000 * 2 ** count, 8000),
};

const hasStopped = (query: Query) =>
  query.isActive() && query.state.fetchStatus === "idle" && isUnreachable(query.state.error);

/** How the questions that wait for the server are going, all together. */
export function readTrouble(): Trouble {
  if (useSlow.getState().count > 0) return "slow";
  const queries = queryClient.getQueryCache().findAll({
    predicate: (query) => query.meta?.untilAwake === true,
  });
  const isRetrying = queries.some(
    ({ state }) => state.fetchStatus !== "idle" && isUnreachable(state.fetchFailureReason),
  );
  if (isRetrying) return "unreachable";
  return queries.some(hasStopped) ? "stopped" : null;
}

function watchTrouble(tell: () => void) {
  const stops = [
    useSlow.subscribe(tell),
    queryClient.getQueryCache().subscribe(notifyManager.batchCalls(tell)),
  ];
  return () => stops.forEach((stop) => stop());
}
export const useTrouble = () => useSyncExternalStore(watchTrouble, readTrouble);

/** Asks everything on the screen again that got no answer. */
export const askAgain = () =>
  queryClient.refetchQueries({ predicate: hasStopped }, { cancelRefetch: false });
