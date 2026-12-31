import type { LibraryFilter, LibraryVideo } from "@pqu/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Library, Pause, Play, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { libraryQuery } from "../../app/queries";
import { run, useRoom } from "../../live/roomStore";
import { buttonClass } from "../../ui/Button";
import Empty from "../../ui/Empty";
import IconButton from "../../ui/IconButton";
import LoadProblem from "../../ui/LoadProblem";
import { formatTime, greeting } from "../../ui/time";
import { useIsWide } from "../../ui/useIsWide";
import { useNow } from "../../ui/useNow";
import { renewOldOrder, setFind, useFind } from "../find/findStore";
import { addVideos, playNow } from "../queue/addVideos";
import Elapsed from "../queue/Elapsed";
import { channelName, VideoPicture, videoTitle } from "../queue/VideoLabel";

const RECENT: LibraryFilter = { view: "recent", sort: "added", q: "" };
const MAX_RECENT = 6;
const MAX_FOR_YOU = 12;
const MAX_CHANNELS = 8;
/** On phones these rows scroll sideways, to the edges of the screen. */
const SIDEWAYS =
  "max-lg:-mx-4 max-lg:flex max-lg:gap-3.5 max-lg:overflow-x-auto max-lg:px-4 max-lg:pb-2 max-lg:[scrollbar-width:none]";

const playableOf = (data: { pages: { videos: LibraryVideo[] }[] } | undefined) =>
  data?.pages.flatMap((page) => page.videos).filter((video) => video.playable) ?? [];

/** The first page of a room: what plays, and what could play next. Uses no searches (H1). */
export default function HomeView() {
  const isWide = useIsWide();
  const order = useFind((state) => state.order);
  useEffect(() => {
    renewOldOrder();
    document.addEventListener("visibilitychange", renewOldOrder);
    return () => document.removeEventListener("visibilitychange", renewOldOrder);
  }, []);
  const recent = useInfiniteQuery(libraryQuery(RECENT));
  // The same list as in Find, so opening that needs no loading.
  const forYou = useInfiniteQuery(libraryQuery({ view: "all", sort: "recommended", q: "", order }));
  const played = playableOf(recent.data).slice(0, MAX_RECENT);
  const recommended = useMemo(() => playableOf(forYou.data), [forYou.data]);

  return (
    <div className="space-y-8 lg:pt-3">
      <div className="space-y-4">
        <h2 className="text-3xl font-extrabold lg:text-4xl">{greeting()}</h2>
        {isWide && <Hero />}
      </div>
      {played.length > 0 && (
        <Part title="Jump back in">
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] lg:gap-2.5">
            {played.map((video) => (
              <RecentVideo key={video.id} video={video} />
            ))}
          </ul>
        </Part>
      )}
      {recommended.length > 0 ? (
        <>
          <Part title="Recommended for this room">
            <ul
              className={`${SIDEWAYS} lg:grid lg:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] lg:gap-x-4 lg:gap-y-5`}
            >
              {recommended.slice(0, MAX_FOR_YOU).map((video) => (
                <Tile key={video.id} video={video} />
              ))}
            </ul>
          </Part>
          <Channels videos={recommended} />
        </>
      ) : forYou.error ? (
        <LoadProblem error={forYou.error} retry={forYou.refetch} />
      ) : forYou.data ? (
        <div className="text-center">
          <Empty icon={Library} title="The library is empty">
            What you add to the queue is kept, and shows up here.
          </Empty>
          <Link to="/room/find" className={buttonClass("main")}>
            <Search aria-hidden className="size-5" />
            Find videos
          </Link>
        </div>
      ) : (
        <p role="status">Loading the library…</p>
      )}
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <h3 className="text-xl font-extrabold">{title}</h3>
      {children}
    </section>
  );
}

function Hero() {
  const ready = useRoom((state) => state.ready);
  const isPaused = useRoom((state) => state.sync.shown.isPaused);
  const item = useRoom((state) => state.sync.shown.items[0]);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  const { playerId, freeAt } = useRoom((state) => state.player);
  const hasPlayer = freeAt > useNow() && playerId !== null;
  if (!item || !video) return null;
  const Icon = isPaused ? Play : Pause;
  return (
    <section
      aria-label="In this room"
      className="flex items-center gap-5 rounded-2xl bg-raised p-4.5"
    >
      <VideoPicture video={video} square className="w-28" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">
          {isPaused
            ? "Paused in this room"
            : hasPlayer
              ? "Playing in this room"
              : "Ready to play in this room"}
        </p>
        <p className="truncate text-2xl font-extrabold" title={videoTitle(video)}>
          {videoTitle(video)}
        </p>
        <p className="truncate text-muted">{channelName(video)}</p>
        <div className="mt-2 max-w-md">
          <Elapsed queueId={item.queueId} video={video} />
        </div>
      </div>
      <button
        type="button"
        aria-label={isPaused ? "Play" : "Pause"}
        title={isPaused ? "Play" : "Pause"}
        disabled={!ready}
        onClick={() => run({ type: "playback.set", isPaused: !isPaused })}
        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-40"
      >
        <Icon aria-hidden className="size-6 fill-current" />
      </button>
    </section>
  );
}

/** Playing it does not lose what plays now: that comes next (Q5). */
function usePlay(video: LibraryVideo) {
  const ready = useRoom((state) => state.ready);
  const isCurrent = useRoom((state) => state.sync.shown.items[0]?.videoId === video.id);
  return {
    isCurrent,
    add: {
      icon: Plus,
      label: `Add ${videoTitle(video)} to the queue`,
      disabled: !ready,
      onClick: () => addVideos([video]),
    },
    play: {
      type: "button",
      "aria-label": `Play ${videoTitle(video)} now`,
      title: `Play ${videoTitle(video)} now`,
      disabled: !ready || isCurrent,
      onClick: () => void playNow(video),
    } as const,
  };
}

function RecentVideo({ video }: { video: LibraryVideo }) {
  const { isCurrent, add, play } = usePlay(video);
  return (
    <li className="flex min-w-0 items-center overflow-hidden rounded-xl bg-raised hover:bg-hover">
      <button {...play} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <VideoPicture video={video} square className="w-14 rounded-none! lg:w-17" />
        <span className="min-w-0 flex-1 max-lg:pr-2">
          <span
            className={`line-clamp-2 text-sm font-bold wrap-anywhere lg:line-clamp-1 lg:text-base ${isCurrent ? "text-accent-ink" : ""}`}
          >
            {videoTitle(video)}
          </span>
          <span className="truncate text-sm text-muted max-lg:hidden lg:block">
            {channelName(video)}
          </span>
        </span>
      </button>
      <IconButton {...add} className="max-lg:hidden" />
    </li>
  );
}

function Tile({ video }: { video: LibraryVideo }) {
  const { isCurrent, add, play } = usePlay(video);
  return (
    <li className="min-w-0 max-lg:w-56 max-lg:shrink-0">
      <button {...play} className="group relative block w-full rounded-xl">
        <VideoPicture video={video} className="w-full rounded-xl!" />
        <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white">
          {formatTime(video.durationSec)}
        </span>
        <span className="absolute inset-0 m-auto flex size-12 items-center justify-center rounded-full bg-accent text-on-accent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-disabled:opacity-0">
          <Play aria-hidden className="size-5 fill-current" />
        </span>
      </button>
      <div className="flex items-center gap-1 pt-1">
        <div className="min-w-0 flex-1">
          <p
            className={`truncate font-bold ${isCurrent ? "text-accent-ink" : ""}`}
            title={video.title}
          >
            {videoTitle(video)}
          </p>
          <p className="truncate text-sm text-muted">{channelName(video)}</p>
        </div>
        <IconButton {...add} />
      </div>
    </li>
  );
}

/** An artist's own channel, not the "Topic" one that YouTube makes, whose picture is worse. */
const hasOwnPicture = (video: LibraryVideo) =>
  Boolean(video.channelPictureUrl) && channelName(video) === video.channelTitle;

/** The YouTube channels of what is recommended. */
function Channels({ videos }: { videos: LibraryVideo[] }) {
  const navigate = useNavigate();
  const channels = new Map<string, LibraryVideo>();
  for (const video of videos) {
    const name = channelName(video);
    if (!name) continue;
    const shown = channels.get(name);
    const isBetter =
      !shown ||
      (!hasOwnPicture(shown) &&
        (hasOwnPicture(video) || (!shown.channelPictureUrl && video.channelPictureUrl)));
    // One that is there already keeps its place.
    if (isBetter) channels.set(name, video);
  }
  return (
    <Part title="Channels">
      <ul
        className={`${SIDEWAYS} lg:grid lg:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] lg:gap-4`}
      >
        {[...channels].slice(0, MAX_CHANNELS).map(([name, video]) => (
          <li key={name} className="max-lg:w-28 max-lg:shrink-0">
            <button
              type="button"
              aria-label={`Videos of ${name}`}
              title={name}
              onClick={() => {
                setFind({ text: name, search: null, view: "all" });
                void navigate("/room/find");
              }}
              className="block w-full rounded-2xl text-center hover:bg-hover lg:p-2"
            >
              <ChannelPicture video={video} />
              <span className="mt-2 block truncate text-sm font-bold">{name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** The profile picture, or one of the channel's videos if there is none or it does not load. */
function ChannelPicture({ video }: { video: LibraryVideo }) {
  const [failedUrl, setFailedUrl] = useState("");
  const url = video.channelPictureUrl;
  if (!url || url === failedUrl) {
    return <VideoPicture video={video} square className="w-full rounded-full!" />;
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      draggable={false}
      onError={() => setFailedUrl(url)}
      className="aspect-square w-full rounded-full bg-raised object-cover"
    />
  );
}
