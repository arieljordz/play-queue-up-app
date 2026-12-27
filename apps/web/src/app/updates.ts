import { create } from "zustand";

/** A newer version of the app is downloaded and waits to be used. */
export const useUpdate = create<{ waiting: ServiceWorker | null }>(() => ({ waiting: null }));

const CHECK_MS = 60 * 60 * 1000;

/** Lets the app open without a connection. */
export async function startServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  // The first one takes over quietly. A later one only after "Reload".
  const hadOne = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadOne) window.location.reload();
  });
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    const look = () => {
      if (hadOne) useUpdate.setState({ waiting: registration.waiting });
    };
    look();
    registration.addEventListener("updatefound", () => {
      registration.installing?.addEventListener("statechange", look);
    });
    setInterval(() => void registration.update().catch(() => {}), CHECK_MS);
  } catch {
    // Not allowed here, as in some private windows. The app works without it.
  }
}
