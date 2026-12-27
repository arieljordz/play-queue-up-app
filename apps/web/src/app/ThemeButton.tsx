import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import IconButton from "../ui/IconButton";

declare global {
  interface Window {
    /** From public/theme.js. */
    applyTheme: () => void;
  }
}

const THEMES = [
  { name: "device", label: "Theme: same as the device", icon: Monitor },
  { name: "light", label: "Theme: light", icon: Sun },
  { name: "dark", label: "Theme: dark", icon: Moon },
] as const;

function readTheme() {
  try {
    const saved = localStorage.getItem("theme");
    return Math.max(
      0,
      THEMES.findIndex((theme) => theme.name === saved),
    );
  } catch {
    return 0;
  }
}

/** Goes from the device's theme to light, to dark, and back. */
export default function ThemeButton() {
  const [index, setIndex] = useState(readTheme);
  const { label, icon } = THEMES[index]!;
  const next = () => {
    const chosen = (index + 1) % THEMES.length;
    try {
      localStorage.setItem("theme", THEMES[chosen]!.name);
    } catch {
      return; // Storage is turned off, so a choice could not be kept.
    }
    window.applyTheme();
    setIndex(chosen);
  };
  return <IconButton icon={icon} label={label} onClick={next} />;
}
