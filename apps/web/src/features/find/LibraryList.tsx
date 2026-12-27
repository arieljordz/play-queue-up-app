import type { LibraryFilter, Video } from "@pqu/shared";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import {
  History,
  Library,
  ListChecks,
  ListMusic,
  ListPlus,
  Search,
  SearchX,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { api } from "../../app/api";
import { libraryQuery, query } from "../../app/queries";
import { showToast, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import Dialog from "../../ui/Dialog";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import AddToPlaylist from "../playlists/AddToPlaylist";
import { addVideos } from "../queue/addVideos";
import FavoriteButton from "./FavoriteButton";
import { setFind, useFind } from "./findStore";
import LayoutSwitch from "./LayoutSwitch";
import SelectionBar from "./SelectionBar";
import { useSelection } from "./useSelection";
import VideoList from "./VideoList";

const VIEWS = [
  { view: "all", label: "All", icon: Library },
  { view: "favorites", label: "Favorites", icon: Star },
  { view: "recent", label: "Recently played", icon: History },
] as const;
/** Queueing more than this asks first. */
const MANY = 25;

/** The room's own videos, filtered by what is typed. */
export default function LibraryList({ q }: { q: string }) {
  const { view, sort } = useFind();
  const filter = { view, sort, q };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {VIEWS.map((option) => (
          <Chip
            key={option.view}
            aria-pressed={view === option.view}
            onClick={() => setFind({ view: option.view })}
          >
            {/* On phones the three only fit on one row without. */}
            <option.icon aria-hidden className="size-4 max-sm:hidden" />
            {option.label}
          </Chip>
        ))}
        <span className="ml-auto flex items-center gap-2">
          {view !== "recent" && (
            <select
              aria-label="Sort by"
              value={sort}
              onChange={(event) => setFind({ sort: event.target.value as LibraryFilter["sort"] })}
              className="min-h-11 rounded-lg border border-muted bg-page px-2"
            >
              <option value="added">Newest first</option>
              <option value="title">By title</option>
            </select>
          )}
          <LayoutSwitch />
        </span>
      </div>
      <Videos filter={filter} />
    </div>
  );
}

function Videos({ filter }: { filter: LibraryFilter }) {
  const ready = useRoom((state) => state.ready);
  const library = useInfiniteQuery(libraryQuery(filter));
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetching, isPlaceholderData } =
    library;
  const selection = useSelection();
  const [asking, setAsking] = useState<"queue" | "delete" | "playlist" | null>(null);
  // Nothing stays ticked that is not shown. The list itself stays while the next one loads.
  const shownFor = `${filter.view} ${filter.q}`;
  const [tickedFor, setTickedFor] = useState(shownFor);
  if (tickedFor !== shownFor) {
    setTickedFor(shownFor);
    selection.stop();
    setAsking(null);
  }
  const videos = data?.pages.flatMap((page) => page.videos) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const count = selection.ids?.size ?? 0;

  const queueAll = useMutation({
    mutationFn: () => api<{ videos: Video[] }>("GET", `/library/playable?${query(filter)}`),
    onSuccess: (found) => addVideos(found.videos),
    onError: (problem) => showToast(problem.message),
  });
  const selectAll = useMutation({
    mutationFn: () => api<{ videoIds: string[] }>("GET", `/library/ids?${query(filter)}`),
    onSuccess: ({ videoIds }) => selection.set(videoIds),
    onError: (problem) => showToast(problem.message),
  });
  const remove = useMutation({
    mutationFn: () =>
      api<{ deleted: number }>("POST", "/library/delete", { videoIds: [...(selection.ids ?? [])] }),
    onSuccess: ({ deleted }) => {
      showToast(`Deleted ${deleted.toLocaleString("en")}`);
      setAsking(null);
      selection.stop();
    },
  });

  if (!data) {
    if (error) return <LoadProblem error={error} retry={refetch} />;
    return <p role="status">Loading the library…</p>;
  }
  return (
    <div className="space-y-2">
      {selection.ids ? (
        <SelectionBar selection={selection} onAll={() => selectAll.mutate()}>
          <Button
            look="delete"
            icon={Trash2}
            disabled={count === 0}
            onClick={() => setAsking("delete")}
          >
            Delete
          </Button>
          <Button
            look="plain"
            icon={ListMusic}
            disabled={count === 0}
            onClick={() => setAsking("playlist")}
          >
            Add to playlist
          </Button>
          <Button
            icon={ListPlus}
            // Only what is loaded: for everything there is "Queue all".
            disabled={!ready || selection.of(videos).length === 0}
            onClick={() => {
              addVideos(selection.of(videos).filter((video) => video.playable));
              selection.stop();
            }}
          >
            Add to queue
          </Button>
        </SelectionBar>
      ) : (
        <div className="flex min-h-11 items-center gap-2">
          <p role="status" className="mr-auto text-sm">
            {total > 0 && `${total.toLocaleString("en")} ${total === 1 ? "video" : "videos"}`}
          </p>
          {total > 0 && (
            <>
              <Button look="plain" icon={ListChecks} onClick={() => selection.set([])}>
                Select
              </Button>
              <Button
                look="plain"
                icon={ListPlus}
                disabled={!ready || queueAll.isPending}
                onClick={() => {
                  if (isPlaceholderData) return; // The count is still the previous list's.
                  if (total > MANY) setAsking("queue");
                  else queueAll.mutate();
                }}
              >
                Queue all
              </Button>
            </>
          )}
        </div>
      )}
      <VideoList
        videos={videos}
        selection={selection}
        actions={(video) => <FavoriteButton video={video} />}
      />
      {total === 0 && !isPlaceholderData && <Nothing filter={filter} />}
      {error && <LoadProblem error={error} retry={fetchNextPage} />}
      {hasNextPage && !error && (
        <LoadMore key={videos.length} busy={isFetching} onMore={() => void fetchNextPage()} />
      )}
      {filter.q && (
        <Button look="plain" icon={Search} onClick={() => setFind({ search: filter.q })}>
          Search YouTube for “{filter.q}”
        </Button>
      )}

      {asking === "queue" && (
        <Dialog title="Queue all?" onClose={() => setAsking(null)}>
          <p>
            This adds {total > 1000 ? "the first 1,000 of " : ""}
            {total.toLocaleString("en")} videos to the queue.
          </p>
          <Button
            icon={ListPlus}
            onClick={() => {
              setAsking(null);
              queueAll.mutate();
            }}
          >
            Queue all
          </Button>
        </Dialog>
      )}
      {asking === "playlist" && (
        <AddToPlaylist
          // A playlist holds up to 1,000. The rest is reported as not fitting.
          videoIds={[...(selection.ids ?? [])].slice(0, 2000)}
          onClose={() => setAsking(null)}
          onDone={() => {
            setAsking(null);
            selection.stop();
          }}
        />
      )}
      {asking === "delete" && (
        <Dialog
          title={`Delete ${count.toLocaleString("en")} ${count === 1 ? "video" : "videos"}?`}
          onClose={() => setAsking(null)}
        >
          <p>They leave this room&apos;s library and its playlists. This cannot be undone.</p>
          {remove.error && <p role="alert">{remove.error.message}</p>}
          <Button
            look="danger"
            icon={Trash2}
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {remove.isPending ? "Deleting…" : "Delete"}
          </Button>
        </Dialog>
      )}
    </div>
  );
}

function Nothing({ filter: { view, q } }: { filter: LibraryFilter }) {
  if (q) return <Empty icon={SearchX} title={`Nothing here for “${q}”`} />;
  if (view === "favorites") {
    return (
      <Empty icon={Star} title="No favorites yet">
        Tap the star of a video to add it.
      </Empty>
    );
  }
  if (view === "recent") {
    return (
      <Empty icon={History} title="Nothing was played yet">
        Videos appear here once a device plays them.
      </Empty>
    );
  }
  return (
    <Empty icon={Library} title="The library is empty">
      Search YouTube or paste a link above. What you add is kept here.
    </Empty>
  );
}

/** Loads the next page when it comes into view. */
function LoadMore({ busy, onMore }: { busy: boolean; onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const more = useEffectEvent(onMore);
  useEffect(() => {
    if (busy) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) more();
      },
      { rootMargin: "600px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [busy]);
  return (
    <div ref={ref} role="status">
      Loading more…
    </div>
  );
}
