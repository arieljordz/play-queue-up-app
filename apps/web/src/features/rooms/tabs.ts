import { House, ListMusic, ListVideo, Search, type LucideIcon } from "lucide-react";

export type TabName = "home" | "find" | "queue" | "playlists";
type Tab = { name: TabName; to: string; label: string; icon: LucideIcon };

/** The pages of a room. On wide screens the queue is always beside the others. */
export const TABS: Tab[] = [
  { name: "home", to: "/room", label: "Home", icon: House },
  { name: "find", to: "/room/find", label: "Find", icon: Search },
  { name: "queue", to: "/room/queue", label: "Queue", icon: ListVideo },
  { name: "playlists", to: "/room/playlists", label: "Playlists", icon: ListMusic },
];
