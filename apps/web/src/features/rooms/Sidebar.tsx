import type { Room } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import {
  History,
  House,
  ListMusic,
  Plus,
  QrCode,
  Search,
  Star,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import AppMenu from "../../app/AppMenu";
import { playlistsQuery } from "../../app/queries";
import { useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import { setFind, useFind } from "../find/findStore";
import Cover from "../playlists/Cover";
import NewPlaylist from "../playlists/NewPlaylist";
import InviteDialog from "./InviteDialog";
import RoomAvatar from "./RoomAvatar";
import type { TabName } from "./tabs";
import { devicesText } from "./text";

/** The words beside an icon. Without room for them they are only read out. */
const WORDS = "max-xl:sr-only";

/** On wide screens: the pages, the playlists and the room (T1). */
export default function Sidebar({ room, tab }: { room: Room; tab: TabName }) {
  const { id } = useParams();
  const view = useFind((state) => state.view);
  const { data: playlists } = useQuery(playlistsQuery);
  const [creating, setCreating] = useState(false);
  const inFind = (wanted: typeof view) => tab === "find" && view === wanted;
  const show = (wanted: typeof view) => () => setFind({ view: wanted, text: "", search: null });

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl bg-surface p-2.5 xl:p-3">
      <Link
        to="/"
        title="All rooms"
        className="mb-2 flex min-h-12 shrink-0 items-center gap-3 rounded-xl px-2.5 text-lg font-extrabold whitespace-nowrap max-xl:justify-center max-xl:px-0"
      >
        <img src="/icon.svg" alt="" className="size-8" />
        <span className={WORDS}>Play Queue Up</span>
      </Link>
      <nav aria-label="Room" className="flex min-h-0 flex-1 flex-col">
        <Item to="/room" label="Home" icon={House} isCurrent={tab === "home"} />
        <Item
          to="/room/find"
          label="Find"
          icon={Search}
          isCurrent={inFind("all")}
          onClick={() => setFind({ view: "all" })}
        />
        <Item
          to="/room/find"
          label="Favorites"
          icon={Star}
          isCurrent={inFind("favorites")}
          onClick={show("favorites")}
        />
        <Item
          to="/room/find"
          label="Recently played"
          icon={History}
          isCurrent={inFind("recent")}
          onClick={show("recent")}
        />
        <div className="mt-3 flex shrink-0 items-center border-t border-line pt-3 max-xl:flex-col">
          <div className="min-w-0 flex-1 max-xl:w-full">
            <Item
              to="/room/playlists"
              label="Playlists"
              icon={ListMusic}
              isCurrent={tab === "playlists" && !id}
            />
          </div>
          <IconButton
            icon={Plus}
            label="New playlist"
            className="text-muted"
            onClick={() => setCreating(true)}
          />
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          {playlists?.map((playlist) => (
            <li key={playlist.id}>
              <Link
                to={`/room/playlists/${playlist.id}`}
                title={playlist.name}
                aria-current={playlist.id === id ? "page" : undefined}
                className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-hover aria-[current=page]:bg-raised max-xl:justify-center"
              >
                <span aria-hidden className="block w-11 shrink-0 overflow-hidden rounded-lg">
                  <Cover urls={playlist.thumbnailUrls} />
                </span>
                <span className={`min-w-0 ${WORDS}`}>
                  <span className="block truncate font-semibold">{playlist.name}</span>
                  <span className="block text-sm text-muted">
                    {playlist.count.toLocaleString("en")}{" "}
                    {playlist.count === 1 ? "video" : "videos"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <RoomCard room={room} />
      {creating && <NewPlaylist onClose={() => setCreating(false)} />}
    </div>
  );
}

type ItemProps = {
  to: string;
  label: string;
  icon: LucideIcon;
  isCurrent: boolean;
  onClick?: () => void;
};

function Item({ to, label, icon: Icon, isCurrent, onClick }: ItemProps) {
  return (
    <Link
      to={to}
      title={label}
      aria-current={isCurrent ? "page" : undefined}
      onClick={onClick}
      className="flex min-h-11 shrink-0 items-center gap-3.5 rounded-xl px-3 font-semibold text-muted hover:bg-hover hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:text-ink max-xl:justify-center max-xl:px-0"
    >
      <Icon aria-hidden className="size-5.5 shrink-0" />
      <span className={`truncate ${WORDS}`}>{label}</span>
    </Link>
  );
}

/** The room, inviting to it, and the menu. A bar on phones, a card in the sidebar. */
export function RoomCard({ room }: { room: Room }) {
  const ready = useRoom((state) => state.ready);
  const devices = useRoom((state) => state.devices);
  const [inviting, setInviting] = useState(false);
  return (
    <div className="flex shrink-0 items-center lg:mt-2 lg:rounded-xl lg:bg-raised lg:p-1.5 lg:max-xl:flex-col">
      <h1 className="flex min-w-0 flex-1 items-center gap-2.5 lg:max-xl:flex-col lg:max-xl:gap-1">
        <RoomAvatar avatar={room.avatar} className="size-10 rounded-xl text-xl" />
        <span className="min-w-0 lg:max-xl:text-center">
          <span className="block truncate font-bold lg:max-xl:sr-only" title={room.name}>
            {room.name}
          </span>
          <span
            role="status"
            className="block text-sm font-normal text-muted lg:max-xl:text-[0.6875rem]"
          >
            {ready ? devicesText(devices) : "Connecting…"}
          </span>
        </span>
      </h1>
      <IconButton icon={QrCode} label="Invite" onClick={() => setInviting(true)} />
      <AppMenu />
      {inviting && <InviteDialog room={room} onClose={() => setInviting(false)} />}
    </div>
  );
}
