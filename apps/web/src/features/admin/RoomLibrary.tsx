import type { LibraryFilter, Room } from "@pqu/shared";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, CheckCheck, Copy, Library, SearchX, Trash2, X } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router";
import { api, queryClient } from "../../app/api";
import { adminLibraryPath, adminLibraryQuery, query } from "../../app/queries";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import Empty from "../../ui/Empty";
import IconButton from "../../ui/IconButton";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import CloseMatches from "../find/CloseMatches";
import LayoutSwitch from "../find/LayoutSwitch";
import LoadMore from "../find/LoadMore";
import { useSelection } from "../find/useSelection";
import VideoList from "../find/VideoList";
import RoomLabel from "../rooms/RoomLabel";
import CopyVideos from "./CopyVideos";

const NONE: ReadonlySet<string> = new Set();
const videosText = (count: number) =>
  `${count.toLocaleString("en")} ${count === 1 ? "video" : "videos"}`;

type Props = { room: Room; others: Room[] };

/** One room's library: search, select, delete, copy to other rooms, clear (A5). */
export default function RoomLibrary({ room, others }: Props) {
  const [text, setText] = useState("");
  const [sort, setSort] = useState<LibraryFilter["sort"]>("added");
  const q = useDeferredValue(text.trim());
  const filter: LibraryFilter = { view: "all", sort, q };
  const library = useInfiniteQuery(adminLibraryQuery(room.id, filter));
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetching, isPlaceholderData } =
    library;
  const selection = useSelection(NONE);
  const [asking, setAsking] = useState<"delete" | "copy" | "clear" | null>(null);
  const [done, setDone] = useState("");
  // Nothing stays ticked that is not shown.
  const [tickedFor, setTickedFor] = useState(q);
  if (tickedFor !== q) {
    setTickedFor(q);
    selection.set([]);
    setAsking(null);
  }
  const videos = data?.pages.flatMap((page) => page.videos) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const videoIds = [...(selection.ids ?? [])];
  const count = videoIds.length;

  const ask = (what: typeof asking) => {
    setDone("");
    remove.reset();
    setAsking(what);
  };
  const selectAll = useMutation({
    mutationFn: () =>
      api<{ videoIds: string[] }>("GET", `${adminLibraryPath(room.id)}/ids?${query(filter)}`),
    onSuccess: (all) => selection.set(all.videoIds),
  });
  const remove = useMutation({
    mutationFn: (everything: boolean) =>
      everything
        ? api<{ deleted: number }>("DELETE", adminLibraryPath(room.id))
        : api<{ deleted: number }>("POST", `${adminLibraryPath(room.id)}/delete`, { videoIds }),
    onSuccess: ({ deleted }) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-library", room.id] });
      selection.set([]);
      setAsking(null);
      setDone(`${videosText(deleted)} deleted.`);
    },
  });

  return (
    <div className="space-y-2">
      <Link to="/admin/library" className="inline-flex min-h-11 items-center gap-2 underline">
        <ArrowLeft aria-hidden className="size-4" />
        All rooms
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="min-w-0">
          <RoomLabel room={room}>
            <span role="status">
              {data ? `${videosText(total)}${q && !isPlaceholderData ? " found" : ""}` : "Library"}
            </span>
          </RoomLabel>
        </h2>
        <Button
          look="delete"
          icon={Trash2}
          disabled={!data || (total === 0 && !q)}
          onClick={() => ask("clear")}
        >
          Clear library
        </Button>
      </div>
      {/* With videos it is said beside the buttons, which stay in view. */}
      <p role="status" className="rounded-lg bg-raised p-3 empty:hidden">
        {videos.length === 0 && done}
      </p>
      {selectAll.error && <Message>{selectAll.error.message}</Message>}

      <div role="search" className="stick -mx-2 flex gap-2 px-2 py-2">
        <div className="relative min-w-0 flex-1">
          <input
            type="search"
            aria-label={`Search the library of ${room.name}`}
            placeholder="Search"
            maxLength={200}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="search-box min-h-11 w-full rounded-lg border border-muted bg-transparent pr-11 pl-3 text-base [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <IconButton
              icon={X}
              label="Clear the search"
              className="absolute top-0 right-0"
              onClick={() => setText("")}
            />
          )}
        </div>
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(event) => setSort(event.target.value as LibraryFilter["sort"])}
          className="min-h-11 rounded-lg border border-muted bg-page px-2"
        >
          <option value="added">Newest</option>
          <option value="title">A to Z</option>
        </select>
        <LayoutSwitch />
      </div>

      {videos.length > 0 && (
        <div className="stick-under -mx-2 px-2 pb-2">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-2 sm:p-3">
            <span role="status" className="mr-auto pl-1 font-medium">
              {count === 0 && done ? done : `${count.toLocaleString("en")} selected`}
            </span>
            {count > 0 && (
              <Button look="plain" icon={X} onClick={() => selection.set([])}>
                None
              </Button>
            )}
            <Button
              look="plain"
              icon={CheckCheck}
              disabled={selectAll.isPending || isPlaceholderData}
              onClick={() => selectAll.mutate()}
            >
              All
            </Button>
            <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
              <Button
                look="delete"
                icon={Trash2}
                disabled={count === 0}
                onClick={() => ask("delete")}
              >
                Delete
              </Button>
              <Button icon={Copy} disabled={count === 0} onClick={() => ask("copy")}>
                Copy to…
              </Button>
            </div>
          </div>
        </div>
      )}
      {!data && !error && <p role="status">Loading the library…</p>}
      <CloseMatches to={data?.pages[0]?.isClose && !isPlaceholderData && q} />
      <VideoList videos={videos} selection={selection} />
      {data &&
        total === 0 &&
        !isPlaceholderData &&
        (q ? (
          <Empty icon={SearchX} title={`Nothing here for “${q}”`} />
        ) : (
          <Empty icon={Library} title="The library is empty">
            What people add in the room is kept here. You can also copy videos from another room.
          </Empty>
        ))}
      {error && <LoadProblem error={error} retry={data ? fetchNextPage : refetch} />}
      {hasNextPage && !error && (
        <LoadMore key={videos.length} busy={isFetching} onMore={() => void fetchNextPage()} />
      )}

      {(asking === "delete" || asking === "clear") && (
        <Dialog
          title={
            asking === "clear" ? `Clear ${room.name}’s library?` : `Delete ${videosText(count)}?`
          }
          onClose={() => setAsking(null)}
        >
          <p>
            {asking === "clear"
              ? "Every video in it is deleted, and the room’s playlists are left empty."
              : `They leave the library of ${room.name} and its playlists.`}{" "}
            This cannot be undone.
          </p>
          {remove.error && <Message>{remove.error.message}</Message>}
          <DialogAction>
            <Button
              look="danger"
              icon={Trash2}
              disabled={remove.isPending}
              onClick={() => remove.mutate(asking === "clear")}
            >
              {remove.isPending ? "Deleting…" : asking === "clear" ? "Clear library" : "Delete"}
            </Button>
          </DialogAction>
        </Dialog>
      )}
      {asking === "copy" && (
        <CopyVideos
          from={room}
          to={others}
          videoIds={videoIds}
          title={`Copy ${videosText(count)}`}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}
