/** Keeps the screen on while something plays. Browsers without this just ignore it. */
export function createWakeLock() {
  let wanted = false;
  let lock: WakeLockSentinel | null = null;

  const apply = async () => {
    if (!wanted) {
      await lock?.release().catch(() => {});
      lock = null;
      return;
    }
    if (document.hidden || (lock && !lock.released)) return;
    try {
      lock = await navigator.wakeLock?.request("screen");
      if (!wanted) void apply();
    } catch {
      // Not allowed, for example with a low battery.
    }
  };
  // The browser ends it when the page is hidden.
  const onVisible = () => void apply();

  return {
    set(on: boolean) {
      if (on === wanted) return;
      wanted = on;
      if (on) document.addEventListener("visibilitychange", onVisible);
      else document.removeEventListener("visibilitychange", onVisible);
      void apply();
    },
  };
}
