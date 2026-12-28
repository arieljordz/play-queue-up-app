import { AppError } from "./errors.js";

export type Pause = ReturnType<typeof createPause>;

/** Holds every change back while everything is being replaced. */
export function createPause() {
  let isOn = false;
  const refuseIfOn = () => {
    if (isOn) {
      throw new AppError(503, "RESTORING", "A backup is being restored. Try again in a minute.");
    }
  };
  return {
    refuseIfOn,
    /** One at a time. */
    async during<T>(work: () => Promise<T>): Promise<T> {
      refuseIfOn();
      isOn = true;
      try {
        return await work();
      } finally {
        isOn = false;
      }
    },
  };
}
