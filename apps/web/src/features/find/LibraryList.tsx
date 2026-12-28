import type { LibraryFilter, Video } from "@pqu/shared";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import {
  ArrowDownAZ,
  CalendarArrowDown,
  History,
  LayoutGrid,
  Library,
  List,
  ListChecks,
  ListMusic,
  ListPlus,
  Search,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  Star,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../app/api";
import { libraryQuery, query } from "../../app/queries";
import { showToast, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import ChoiceGroup from "../../ui/ChoiceGroup";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import MenuButton from "../../ui/MenuButton";
import AddToPlaylist from "../playlists/AddToPlaylist";
import { addVideos } from "../queue/addVideos";
import { videoTitle } from "../queue/VideoLabel";
import CloseMatches from "./CloseMatches";
import FavoriteButton, { FavoriteChoice, FavoriteMark } from "./FavoriteButton";
import { newOrder, renewOldOrder, setFind, useFind } from "./findStore";
import { setVideoLayout, useVideoLayout } from "./layout";
import LoadMore from "./LoadMore";
import SelectionBar from "./SelectionBar";
import { useSelection } from "./useSelection";
import VideoList from "./VideoList";

const VIEWS = [
  { view: "all", label: "All" },
  { view: "favorites", label: "Favorites" },
  { view: "recent", label: "Recent" },
] as const;
const SORTS = [
  { value: "recommended", label: "Recommended", icon: Sparkles },
  { value: "added", label: "Newest", icon: CalendarArrowDown },
  { value: "title", label: "A to Z", icon: ArrowDownAZ },
] as const;
const LAYOUTS = [
  { value: "list", label: "List", icon: List },
  { value: "grid", label: "Grid", icon: LayoutGrid },
] as const;
/** Queueing more than this asks first. */
const MANY = 25;

/** The room's own videos, filtered by what is typed. */
export default function LibraryList({ q }: { q: string }) {
  const { view, sort, order } = useFind();
  const filter = { view, sort, q, ...(sort === "recommended" && { order }) };
  useEffect(() => {
    renewOldOrder();
    document.addEventListener("visibilitychange", renewOldOrder);
    return () => document.removeEventListener("visibilitychange", renewOldOrder);
  }, []);
  const ready = useRoom((state) => state.ready);
  const library = useInfiniteQuery(libraryQuery(filter));
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetching, isPlaceholderData } =
    library;
  const selection = useSelection();
  const [asking, setAsking] = useState<"queue" | "playlist" | null>(null);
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
  const countText = `${total.toLocaleString("en")} ${total === 1 ? "video" : "videos"}`;
  const layout = useVideoLayout();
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

  return (
    <div className="space-y-1">
      {selection.ids ? (
        <SelectionBar selection={selection} onAll={() => selectAll.mutate()}>
          <Button
            look="plain"
            icon={ListMusic}
            disabled={count === 0}
            onClick={() => setAsking("playlist")}
          >
            <span>
              <span className="max-sm:sr-only">Add to </span>
              <span className="max-sm:capitalize">playlist</span>
            </span>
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
            <span>
              <span className="max-sm:sr-only">Add to </span>
              <span className="max-sm:capitalize">queue</span>
            </span>
          </Button>
        </SelectionBar>
      ) : (
        // On phones it scrolls away with the list.
        <div className="stick-under -mx-2 flex items-center gap-2 px-2 pb-2 max-lg:static!">
          <div role="group" aria-label="Show" className="mr-auto flex gap-2 max-[22rem]:gap-1">
            {VIEWS.map((option) => (
              <Chip
                key={option.view}
                aria-pressed={view === option.view}
                onClick={() => setFind({ view: option.view })}
              >
                {option.label}
              </Chip>
            ))}
          </div>
          <p role="status" className="text-sm whitespace-nowrap text-muted max-sm:sr-only">
            {total > 0 && countText}
          </p>
          <MenuButton icon={SlidersHorizontal} label="Sort, layout and more" title="Library">
            {(close) => (
              <div className="space-y-3">
                {view !== "recent" && (
                  <ChoiceGroup
                    label="Sort by"
                    choices={SORTS}
                    value={sort}
                    onChoose={(chosen) => {
                      setFind({ sort: chosen });
                      // Choosing it again asks for a new one.
                      if (chosen === "recommended") newOrder();
                      close();
                    }}
                  />
                )}
                <ChoiceGroup
                  label="Show as"
                  choices={LAYOUTS}
                  value={layout}
                  onChoose={(chosen) => {
                    setVideoLayout(chosen);
                    close();
                  }}
                />
                {total > 0 && (
                  <>
                    <Button
                      look="plain"
                      icon={ListChecks}
                      className="w-full"
                      onClick={() => {
                        close();
                        selection.set([]);
                      }}
                    >
                      Select videos
                    </Button>
                    <Button
                      look="plain"
                      icon={ListPlus}
                      className="w-full"
                      // Until the list is there, the count is still the previous one's.
                      disabled={!ready || queueAll.isPending || isPlaceholderData}
                      onClick={() => {
                        close();
                        if (total > MANY) setAsking("queue");
                        else queueAll.mutate();
                      }}
                    >
                      Queue all ({countText})
                    </Button>
                  </>
                )}
              </div>
            )}
          </MenuButton>
        </div>
      )}
      {!data && !error && <p role="status">Loading the library…</p>}
      <CloseMatches to={data?.pages[0]?.isClose && !isPlaceholderData && filter.q} />
      <VideoList
        videos={videos}
        selection={selection}
        versionsFor={{ place: "library" }}
        // Among the favorites every star would be the same.
        mark={(video) => view !== "favorites" && <FavoriteMark video={video} />}
        actions={(video) => (
          <>
            <FavoriteButton video={video} inRow={view === "favorites" ? "plain" : "marked"} />
            <MenuButton
              label={`More for ${videoTitle(video)}`}
              title={videoTitle(video)}
              className="mouse:hidden"
            >
              {() => <FavoriteChoice video={video} className="w-full" />}
            </MenuButton>
          </>
        )}
      />
      {data && total === 0 && !isPlaceholderData && <Nothing filter={filter} />}
      {error && <LoadProblem error={error} retry={data ? fetchNextPage : refetch} />}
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
          <DialogAction>
            <Button
              icon={ListPlus}
              onClick={() => {
                setAsking(null);
                queueAll.mutate();
              }}
            >
              Queue all
            </Button>
          </DialogAction>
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
