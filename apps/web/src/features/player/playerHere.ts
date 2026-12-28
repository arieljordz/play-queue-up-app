import { create } from "zustand";
import { useRoom } from "../../live/roomStore";
import { useNow } from "../../ui/useNow";

const KEY = "player-here";

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // Storage is turned off.
  }
}

/** The last player this browser started, in this tab or another one. */
const useStarted = create<{ playerId: string | null }>(() => ({ playerId: read() }));
window.addEventListener("storage", ({ key }) => {
  if (key === KEY) useStarted.setState({ playerId: read() });
});

export function startedHere(playerId: string) {
  useStarted.setState({ playerId });
  try {
    localStorage.setItem(KEY, playerId);
  } catch {
    // Storage is turned off, so only this tab knows.
  }
}

/** Whether this browser is the one that plays the room. */
export function useIsPlayerHere() {
  const { playerId, freeAt } = useRoom((state) => state.player);
  const started = useStarted((state) => state.playerId);
  const now = useNow();
  return playerId !== null && playerId === started && freeAt > now;
}
