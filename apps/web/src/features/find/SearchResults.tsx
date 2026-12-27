import { useInfiniteQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { searchQuery } from "../../app/queries";
import Button from "../../ui/Button";
import LoadProblem from "../../ui/LoadProblem";
import FoundVideos from "./FoundVideos";
import { setFind } from "./findStore";

export default function SearchResults({ q }: { q: string }) {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery(
    searchQuery(q),
  );
  // Pages of a search can overlap.
  const videos = [
    ...new Map(data?.pages.flatMap((page) => page.videos).map((v) => [v.id, v])).values(),
  ];

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setFind({ search: null })}
        className="inline-flex min-h-11 items-center gap-2 underline"
      >
        <ArrowLeft aria-hidden className="size-5" />
        Back to the library
      </button>
      {data ? (
        <FoundVideos
          videos={videos}
          title={videos.length > 0 ? `“${q}” on YouTube` : `Nothing found for “${q}”`}
        />
      ) : (
        !error && <p role="status">Searching YouTube…</p>
      )}
      {error && <LoadProblem error={error} retry={data ? fetchNextPage : refetch} />}
      {hasNextPage && !error && (
        <Button
          look="plain"
          icon={ChevronDown}
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? "Searching…" : "More results"}
        </Button>
      )}
    </div>
  );
}
