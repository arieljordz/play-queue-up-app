import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import ChoiceGroup from "../ui/ChoiceGroup";

declare global {
  interface Window {
    /** From public/theme.js. */
    applyTheme: () => void;
  }
}

const THEMES = [
  { value: "device", label: "Device", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
] as const;
type Theme = (typeof THEMES)[number]["value"];

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem("theme");
    return THEMES.find((theme) => theme.value === saved)?.value ?? "device";
  } catch {
    return "device";
  }
}

/** The device's theme, light, or dark. */
export default function ThemeChoice() {
  const [theme, setTheme] = useState(readTheme);
  const choose = (chosen: Theme) => {
    try {
      localStorage.setItem("theme", chosen);
    } catch {
      return; // Storage is turned off, so a choice could not be kept.
    }
    window.applyTheme();
    setTheme(chosen);
  };
  return <ChoiceGroup label="Theme" choices={THEMES} value={theme} onChoose={choose} />;
}
