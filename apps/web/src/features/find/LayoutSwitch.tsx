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
  const other = CHOICES.find(({ layout }) => layout !== current)!;
  return (
    <>
      {/* Phones have room for one button: what it changes to. */}
      <IconButton
        icon={other.icon}
        label={other.label}
        className="border border-line sm:hidden"
        onClick={() => setVideoLayout(other.layout)}
      />
      <div
        role="group"
        aria-label="Show videos as"
        className="flex shrink-0 rounded-lg border border-line max-sm:hidden"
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
    </>
  );
}
