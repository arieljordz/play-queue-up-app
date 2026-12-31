import { create } from "zustand";

/** Chrome, Edge and other browsers built on them send it when the app can be installed. */
type InstallEvent = Event & { prompt: () => Promise<unknown> };

const INSTALLED = window.matchMedia("(display-mode: standalone)");

type InstallState = { offer: InstallEvent | null; isInstalled: boolean };

/** Whether the app runs as an installed one, and the browser's offer to install it. */
export const useInstall = create<InstallState>(() => ({
  offer: null,
  isInstalled: INSTALLED.matches,
}));

/** The offer comes once, soon after the page has loaded, so this starts with the app. */
export function watchInstall() {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Nothing opens by itself: the button in the menu does it.
    event.preventDefault();
    useInstall.setState({ offer: event as InstallEvent });
  });
  window.addEventListener("appinstalled", () =>
    useInstall.setState({ offer: null, isInstalled: true }),
  );
  INSTALLED.addEventListener("change", ({ matches }) => {
    if (matches) useInstall.setState({ isInstalled: true });
  });
}

/** Opens the browser's own install window. */
export async function askToInstall(offer: InstallEvent) {
  // Each offer works only once.
  useInstall.setState({ offer: null });
  await offer.prompt();
}
