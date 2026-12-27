import type { LibraryFilter, LibraryVideo, Video } from "@pqu/shared";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { api } from "../../app/api";
import { libraryQuery, query } from "../../app/queries";
import { showToast, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import IconButton from "../../ui/IconButton";
import LoadProblem from "../../ui/LoadProblem";
import AddToPlaylist from "../playlists/AddToPlaylist";
import { addVideos } from "../queue/addVideos";
import { videoTitle } from "../queue/VideoLabel";
import { setFind, useFind } from "./findStore";
import SelectionBar from "./SelectionBar";
import { useSelection } from "./useSelection";
import VideoList from "./VideoList";

const VIEWS = [
  { view: "all", label: "All" },
  { view: "favorites", label: "Favorites" },
  { view: "recent", label: "Recently played" },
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
          <button
            key={option.view}
            type="button"
            aria-pressed={view === option.view}
            onClick={() => setFind({ view: option.view })}
            className="min-h-11 rounded-full bg-neutral-200 px-4 text-sm font-medium aria-pressed:bg-teal-700 aria-pressed:text-white dark:bg-neutral-800"
          >
            {option.label}
          </button>
        ))}
        {view !== "recent" && (
          <select
            aria-label="Sort by"
            value={sort}
            onChange={(event) => setFind({ sort: event.target.value as LibraryFilter["sort"] })}
            className="ml-auto min-h-11 rounded-lg border border-neutral-500 bg-white px-2 dark:bg-neutral-950"
          >
            <option value="added">Newest first</option>
            <option value="title">By title</option>
          </select>
        )}
      </div>
      {/* A new list for each view, so nothing stays ticked that is not shown. */}
      <Videos key={`${view} ${q}`} filter={filter} />
    </div>
  );
}

function Videos({ filter }: { filter: LibraryFilter }) {
  const ready = useRoom((state) => state.ready);
  const library = useInfiniteQuery(libraryQuery(filter));
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetching } = library;
  const selection = useSelection();
  const [asking, setAsking] = useState<"queue" | "delete" | "playlist" | null>(null);
  const videos = data?.pages.flatMap((page) => page.videos) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const count = selection.ids?.size ?? 0;

  const favorite = useMutation({
    mutationFn: ({ id, isFavorite }: LibraryVideo) =>
      api("PATCH", `/library/${id}`, { isFavorite: !isFavorite }),
    onError: (problem) => showToast(problem.message),
    onSettled: () => refetch(),
  });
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
          <Button look="danger" disabled={count === 0} onClick={() => setAsking("delete")}>
            Delete
          </Button>
          <Button look="plain" disabled={count === 0} onClick={() => setAsking("playlist")}>
            Add to playlist
          </Button>
          <Button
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
            {total === 0
              ? emptyText(filter)
              : `${total.toLocaleString("en")} ${total === 1 ? "video" : "videos"}`}
          </p>
          {total > 0 && (
            <>
              <Button look="plain" onClick={() => selection.set([])}>
                Select
              </Button>
              <Button
                look="plain"
                disabled={!ready || queueAll.isPending}
                onClick={() => (total > MANY ? setAsking("queue") : queueAll.mutate())}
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
        actions={(video) => (
          <IconButton
            icon={Star}
            label={`${videoTitle(video)}: favorite`}
            aria-pressed={video.isFavorite}
            disabled={favorite.isPending && favorite.variables.id === video.id}
            onClick={() => favorite.mutate(video)}
          />
        )}
      />
      {error && <LoadProblem error={error} retry={fetchNextPage} />}
      {hasNextPage && !error && (
        <LoadMore key={videos.length} busy={isFetching} onMore={() => void fetchNextPage()} />
      )}
      {filter.q && (
        <Button look="plain" onClick={() => setFind({ search: filter.q })}>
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
          <Button look="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
            {remove.isPending ? "Deleting…" : "Delete"}
          </Button>
        </Dialog>
      )}
    </div>
  );
}

function emptyText({ view, q }: LibraryFilter) {
  if (q) return `Nothing here for “${q}”.`;
  if (view === "favorites") return "No favorites yet. Tap a star to add one.";
  if (view === "recent") return "Nothing was played yet.";
  return "The library is empty. Search YouTube or paste a link to fill it.";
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
