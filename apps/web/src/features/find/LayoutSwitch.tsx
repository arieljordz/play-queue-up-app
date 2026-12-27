import { LayoutGrid, List } from "lucide-react";
import IconButton from "../../ui/IconButton";
import { setVideoLayout, useVideoLayout } from "./layout";

const CHOICES = [
  { layout: "list", label: "Show as a list", icon: List },
  { layout: "grid", label: "Show as a grid", icon: LayoutGrid },
] as const;

/** Rows or tiles, for the library and for what was found on YouTube. */
export default function LayoutSwitch() {
  const current = useVideoLayout();
  return (
    <div
      role="group"
      aria-label="Show videos as"
      className="flex shrink-0 rounded-lg border border-line"
    >
      {CHOICES.map(({ layout, label, icon }) => (
        <IconButton
          key={layout}
          icon={icon}
          label={label}
          aria-pressed={current === layout}
          onClick={() => setVideoLayout(layout)}
        />
      ))}
    </div>
  );
}
