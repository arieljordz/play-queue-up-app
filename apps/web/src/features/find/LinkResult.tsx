import { MAX_LIST, searchList, type FoundLink } from "@pqu/shared";
import { ChevronsDown, ListMusic } from "lucide-react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { linkQuery, listQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Field from "../../ui/Field";
import LoadProblem from "../../ui/LoadProblem";
import CloseMatches from "./CloseMatches";
import FoundVideos from "./FoundVideos";
import { setFind } from "./findStore";
import { BlockedActions } from "./OtherVersions";

/** What a pasted link leads to: a video, or a playlist's or channel's videos. */
export default function LinkResult({ text }: { text: string }) {
  const { data, error, refetch } = useQuery(linkQuery(text));
  if (error) return <LoadProblem error={error} retry={refetch} />;
  if (!data) return <p role="status">Opening the link…</p>;
  if (data.kind !== "video") return <ListResult list={data} />;

  const { video, playlistId } = data;
  return (
    <div className="space-y-4">
      <FoundVideos
        videos={[video]}
        title={video.playable ? "Video" : "This video cannot be played in the app"}
      />
      <BlockedActions video={video} use={{ place: "queue" }} />
      {playlistId && (
        <Button
          look="plain"
          icon={ListMusic}
          onClick={() => setFind({ text: `https://www.youtube.com/playlist?list=${playlistId}` })}
        >
          Show the whole playlist
        </Button>
      )}
    </div>
  );
}

function ListResult({ list }: { list: Exclude<FoundLink, { kind: "video" }> }) {
  const [withShorts, setWithShorts] = useState(false);
  const [words, setWords] = useState("");
  const [loadingAll, setLoadingAll] = useState(false);
  const id = withShorts && list.withShortsId ? list.withShortsId : list.listId;
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery(
    listQuery(id),
  );

  const pages = data?.pages ?? [];
  // A playlist can hold the same video twice.
  const all = [...new Map(pages.flatMap((p) => p.videos).map((v) => [v.id, v])).values()];
  const { found: shown, isClose } = words.trim()
    ? searchList(all, (video) => video.title, words)
    : { found: all, isClose: false };
  const total = Math.min(pages[0]?.total ?? 0, MAX_LIST);
  const skipped = pages.reduce((sum, page) => sum + page.skipped, 0);

  const loadAll = async () => {
    setLoadingAll(true);
    let more = true;
    while (more) {
      const result = await fetchNextPage();
      more = result.hasNextPage && !result.error;
    }
    setLoadingAll(false);
  };

  return (
    <div className="space-y-4">
      {list.withShortsId && (
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={withShorts}
            disabled={loadingAll}
            onChange={(event) => setWithShorts(event.target.checked)}
            className="size-5 accent-primary"
          />
          Include Shorts
        </label>
      )}
      <Field
        label="Only titles with these words"
        type="search"
        value={words}
        onChange={(event) => setWords(event.target.value)}
      />
      {data ? (
        <>
          <CloseMatches to={isClose && words.trim()} />
          <FoundVideos key={id} videos={shown} title={list.title} playlistName={list.title} />
          <p role="status" className="text-sm text-muted">
            {words.trim() && `${shown.length.toLocaleString("en")} match. `}
            {hasNextPage
              ? `Loaded ${all.length.toLocaleString("en")} of about ${total.toLocaleString("en")}.`
              : `${all.length.toLocaleString("en")} videos.`}
            {skipped > 0 && ` ${skipped.toLocaleString("en")} cannot be played here.`}
          </p>
        </>
      ) : (
        !error && <p role="status">Loading the videos…</p>
      )}
      {error && <LoadProblem error={error} retry={data ? fetchNextPage : refetch} />}
      {hasNextPage && !error && (
        <Button
          look="plain"
          icon={ChevronsDown}
          disabled={loadingAll || isFetchingNextPage}
          onClick={() => void loadAll()}
        >
          {loadingAll ? "Loading…" : "Load all"}
        </Button>
      )}
    </div>
  );
}
