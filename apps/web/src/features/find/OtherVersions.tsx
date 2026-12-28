import type { PlaylistResult, Video } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink, Replace, Search } from "lucide-react";
import { useEffect } from "react";
import { create } from "zustand";
import { api, queryClient } from "../../app/api";
import { findVersions, versionsQuery } from "../../app/queries";
import { showToast, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import IconButton from "../../ui/IconButton";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import { useIsPlayerHere } from "../player/playerHere";
import { addVideos, playNext } from "../queue/addVideos";
import VideoLabel, { videoTitle } from "../queue/VideoLabel";
import { openOnYouTube } from "./openOnYouTube";
import { saveVideos } from "./saveVideos";

/** What happens with the version someone chooses. */
export type VersionFor =
  | { place: "queue" }
  /** The blocked one was skipped just now. */
  | { place: "next" }
  | { place: "library" }
  | { place: "playlist"; id: string };

type Asked = { video: Video; use: VersionFor };
const useAsked = create<{ asked: Asked | null }>(() => ({ asked: null }));
export const askForVersion = (video: Video, use: VersionFor) =>
  useAsked.setState({ asked: { video, use } });
const close = () => useAsked.setState({ asked: null });

/** Removed videos have no title to look for, and live ones no length to compare. */
const canHaveVersions = (video: Video) => video.title !== "" && video.durationSec > 0;

/** What can be done with a video that cannot be played in the app (F10, F11). */
export function BlockedActions(props: Asked & { inRow?: boolean }) {
  // Nearly every video of a long list ends here.
  return !props.video.playable && props.video.title ? <Actions {...props} /> : null;
}

function Actions({ video, use, inRow = false }: Asked & { inRow?: boolean }) {
  const ready = useRoom((state) => state.ready);
  const isPlayerHere = useIsPlayerHere();
  const find = () => askForVersion(video, use);
  const open = () => openOnYouTube(video);
  if (inRow) {
    return (
      <>
        {canHaveVersions(video) && (
          <IconButton
            icon={Replace}
            label={`Find another version of ${videoTitle(video)}`}
            onClick={find}
          />
        )}
        {isPlayerHere && (
          <IconButton
            icon={ExternalLink}
            label={`Open ${videoTitle(video)} on YouTube`}
            disabled={!ready}
            onClick={open}
          />
        )}
      </>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {canHaveVersions(video) && (
        <Button icon={Replace} onClick={find}>
          Find another version
        </Button>
      )}
      {isPlayerHere && (
        <Button look="plain" icon={ExternalLink} disabled={!ready} onClick={open}>
          Open on YouTube
        </Button>
      )}
    </div>
  );
}

/** Shows the popup when something on the page asked for it. */
export default function OtherVersions() {
  const asked = useAsked((state) => state.asked);
  // Not in the next room.
  useEffect(() => close, []);
  return asked && <Versions key={asked.video.id} {...asked} />;
}

async function choose(video: Video, blocked: Video, use: VersionFor) {
  switch (use.place) {
    case "queue":
      return addVideos([video]);
    case "next":
      return playNext(video);
    case "library":
      return saveVideos([video.id]);
    case "playlist": {
      const { result } = await api<{ result: PlaylistResult | null }>(
        "PATCH",
        `/playlists/${use.id}`,
        { replace: blocked.id, with: video.id },
      );
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      showToast(
        !result
          ? "That video is no longer in the playlist."
          : result.already > 0
            ? `${video.title} was already in the playlist. The blocked video was removed.`
            : `Replaced with ${video.title}`,
      );
    }
  }
}

function Versions({ video, use }: Asked) {
  const ready = useRoom((state) => state.ready);
  const isPlayerHere = useIsPlayerHere();
  const { data, error, refetch } = useQuery(versionsQuery(video.id));
  const search = useMutation({
    mutationFn: () => findVersions(video.id, true),
    onSuccess: (found) => queryClient.setQueryData(versionsQuery(video.id).queryKey, found),
  });
  const pick = useMutation({
    mutationFn: (chosen: Video) => choose(chosen, video, use),
    onSuccess: close,
  });
  const problem = search.error ?? pick.error;
  const needsQueue = use.place === "queue" || use.place === "next";

  return (
    <Dialog title="Find another version" onClose={close}>
      <p className="text-sm text-muted">
        “{video.title}” cannot be played in the app.{" "}
        {use.place === "playlist" && "What you choose takes its place in the playlist."}
        {use.place === "library" && "What you choose is added to the library."}
        {use.place === "queue" && "What you choose is added to the queue."}
        {use.place === "next" && "What you choose plays next."}
      </p>
      {!data && !error && <p role="status">Looking in the library and earlier searches…</p>}
      {!data && error && <LoadProblem error={error} retry={refetch} />}
      {data && data.videos.length > 0 && (
        <ul>
          {data.videos.map((found) => (
            <li key={found.id}>
              <button
                type="button"
                disabled={pick.isPending || (needsQueue && !ready)}
                onClick={() => pick.mutate(found)}
                className="flex min-h-16 w-full items-center rounded-lg px-2 py-1.5 text-left hover:bg-hover disabled:opacity-50"
              >
                <VideoLabel video={found} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {data && data.videos.length === 0 && (
        <p role="status">
          {data.searched
            ? "No good match was found on YouTube."
            : "Nothing like it in the library or earlier searches."}
        </p>
      )}
      {problem && <Message>{problem.message}</Message>}
      {data && !data.searched && (
        <p className="text-sm text-muted">
          {data.searchesLeft > 0
            ? `Searching YouTube uses 1 of the ${data.searchesLeft} searches left today.`
            : "No YouTube searches are left for today."}
        </p>
      )}
      {(isPlayerHere || (data && !data.searched)) && (
        <DialogAction>
          {isPlayerHere && (
            <Button
              look="plain"
              icon={ExternalLink}
              disabled={!ready}
              onClick={() => {
                openOnYouTube(video);
                close();
              }}
            >
              Open on YouTube
            </Button>
          )}
          {data && !data.searched && (
            <Button
              icon={Search}
              disabled={search.isPending || data.searchesLeft === 0}
              onClick={() => search.mutate()}
            >
              {search.isPending ? "Searching…" : "Search YouTube"}
            </Button>
          )}
        </DialogAction>
      )}
    </Dialog>
  );
}
