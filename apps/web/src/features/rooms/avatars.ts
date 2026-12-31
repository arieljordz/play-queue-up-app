import type { Avatar } from "@pqu/shared";
import {
  Cat,
  createLucideIcon,
  Drum,
  Guitar,
  Headphones,
  MicVocal,
  Panda,
  Piano,
  Popcorn,
  Rocket,
  Sofa,
  Star,
  type LucideIcon,
} from "lucide-react";

/** Lucide has none. Drawn on the same grid, with the same line. */
const Trumpet = createLucideIcon("trumpet", [
  ["path", { d: "M2 8.500v3", key: "mouthpiece" }],
  ["path", { d: "M2 10h13c3 0 5-1.500 7-4v8c-2-2.500-4-4-7-4", key: "bell" }],
  ["path", { d: "M6 10v5a3 3 0 0 0 3 3h3a3 3 0 0 0 3-3v-5", key: "tube" }],
  ["path", { d: "M8.500 10V6", key: "valve-1" }],
  ["path", { d: "M12.500 10V6", key: "valve-2" }],
]);

export const AVATAR_ICONS: Record<Avatar, LucideIcon> = {
  microphone: MicVocal,
  guitar: Guitar,
  piano: Piano,
  drum: Drum,
  headphones: Headphones,
  trumpet: Trumpet,
  popcorn: Popcorn,
  sofa: Sofa,
  star: Star,
  rocket: Rocket,
  cat: Cat,
  panda: Panda,
};

/** A color of its own for each, so that rooms are easy to tell apart. */
export const AVATAR_TILES: Record<Avatar, string> = {
  microphone: "bg-tile-crimson",
  guitar: "bg-tile-indigo",
  piano: "bg-tile-moss",
  drum: "bg-tile-green",
  headphones: "bg-tile-violet",
  trumpet: "bg-tile-teal",
  popcorn: "bg-tile-brick",
  sofa: "bg-tile-magenta",
  star: "bg-tile-gold",
  rocket: "bg-tile-slate",
  cat: "bg-tile-blue",
  panda: "bg-tile-stone",
};
