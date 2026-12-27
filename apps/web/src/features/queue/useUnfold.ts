import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";

/** So that brushing past the edge does not make it flicker. */
const CLOSE_MS = 300;

/**
 * Something that opens while it is used: under the mouse, with the keyboard's focus
 * in it, or after a tap, until a tap elsewhere. Spread the props on its element.
 */
export function useUnfold() {
  const root = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isTapped, setIsTapped] = useState(false);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What the next click comes from. Null for the keyboard. */
  const pointer = useRef<string | null>(null);
  useEffect(() => () => clearTimeout(closing.current), []);

  useEffect(() => {
    if (!isTapped) return;
    const closeOutside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setIsTapped(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isTapped]);

  return {
    isOpen: isHovered || isFocused || isTapped,
    /** Opens or closes it if this click was a tap. Says whether it was one. */
    tap: () => {
      const isTap = pointer.current === "touch" || pointer.current === "pen";
      pointer.current = null;
      if (isTap) setIsTapped(!isTapped);
      return isTap;
    },
    root,
    props: {
      onPointerEnter: ({ pointerType }: PointerEvent) => {
        if (pointerType !== "mouse") return;
        clearTimeout(closing.current);
        setIsHovered(true);
      },
      onPointerLeave: ({ pointerType }: PointerEvent) => {
        if (pointerType !== "mouse") return;
        clearTimeout(closing.current);
        closing.current = setTimeout(() => setIsHovered(false), CLOSE_MS);
      },
      onPointerDown: ({ pointerType }: PointerEvent) => {
        pointer.current = pointerType;
      },
      // A mouse click also gives the focus. That must not keep it open.
      onFocus: ({ target }: FocusEvent) => {
        if (target.matches(":focus-visible")) setIsFocused(true);
      },
      onBlur: ({ relatedTarget }: FocusEvent) => {
        if (!root.current?.contains(relatedTarget)) setIsFocused(false);
      },
      onKeyDown: ({ key }: { key: string }) => {
        pointer.current = null;
        if (key !== "Escape") return;
        setIsTapped(false);
        setIsFocused(false);
      },
    },
  };
}
