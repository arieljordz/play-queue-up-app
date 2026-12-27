import { personName } from "@pqu/shared";
import { create } from "zustand";

const KEY = "name";

/** Empty when it is not a usable name. */
const clean = (text: string | null) => personName.safeParse(text).data ?? "";

function read() {
  try {
    return clean(localStorage.getItem(KEY));
  } catch {
    return ""; // Storage is turned off.
  }
}

/** What this person is called on the videos they add (R7). Empty: nothing is shown. */
export const useMyName = create<{ name: string }>(() => ({ name: read() }));

export function setMyName(text: string) {
  const name = clean(text);
  useMyName.setState({ name });
  try {
    if (name) localStorage.setItem(KEY, name);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is turned off, so it lasts until the page closes.
  }
}
