import type { ChangePlaylistInput, Playlist, Video } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, ListMusic, ListPlus, Pencil, Play, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { api, queryClient } from "../../app/api";
import { playlistQuery } from "../../app/queries";
import { showToast, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import Empty from "../../ui/Empty";
import IconButton from "../../ui/IconButton";
import LoadProblem from "../../ui/LoadProblem";
import RowMenu, { MoveAndRemove } from "../../ui/RowMenu";
import SortableList from "../../ui/SortableList";
import { BlockedActions } from "../find/OtherVersions";
import { addVideos, playVideos } from "../queue/addVideos";
import VideoLabel, { videoTitle } from "../queue/VideoLabel";
import Cover from "./Cover";
import NameForm from "./NameForm";

const keyOf = (video: Video) => video.id;

export default function OnePlaylist({ id }: { id: string }) {
  const { data, error, refetch } = useQuery(playlistQuery(id));
  return (
    <div className="space-y-4">
      <Link to="/room/playlists" className="inline-flex min-h-11 items-center gap-2 underline">
        <ArrowLeft aria-hidden className="size-5" />
        All playlists
      </Link>
      {data ? (
        <Opened playlist={data} />
      ) : error ? (
        <LoadProblem error={error} retry={refetch} />
      ) : (
        <p role="status">Loading the playlist…</p>
      )}
    </div>
  );
}

function Opened({ playlist: { id, name, videos } }: { playlist: Playlist }) {
  const ready = useRoom((state) => state.ready);
  const navigate = useNavigate();
  const [open, setOpen] = useState<"rename" | "delete" | null>(null);
  const playable = videos.filter((video) => video.playable);

  const change = useMutation({
    mutationFn: (input: ChangePlaylistInput) => api("PATCH", `/playlists/${id}`, input),
    // Shown at once. The answer, or another device's change, then corrects it.
    onMutate: (input) => {
      const { queryKey } = playlistQuery(id);
      void queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, (old) => old && changed(old, input));
    },
    onSuccess: () => setOpen(null),
    onError: (error) => showToast(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["playlists"] }),
  });
  const remove = useMutation({
    mutationFn: () => api("DELETE", `/playlists/${id}`),
    onSuccess: () => navigate("/room/playlists", { replace: true }),
    onError: (error) => showToast(error.message),
  });

  const move = (id: string, before: string | null) => change.mutate({ move: id, before });
  const row = (video: Video, handle: ReactNode) => (
    <>
      {handle}
      <VideoLabel video={video} />
      <BlockedActions video={video} use={{ place: "playlist", id }} inRow />
      <RowMenu title={videoTitle(video)}>
        {(close) => (
          <MoveAndRemove
            keys={videos.map(keyOf)}
            itemKey={video.id}
            firstLabel="To the top"
            onMove={move}
            onRemove={() => change.mutate({ remove: video.id })}
            close={close}
          />
        )}
      </RowMenu>
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-6">
        <div className="hidden w-44 shrink-0 overflow-hidden rounded-2xl lg:block">
          <Cover urls={videos.slice(0, 4).map((video) => video.thumbnailUrl)} />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-sm text-muted">
              Playlist, {videos.length.toLocaleString("en")}{" "}
              {videos.length === 1 ? "video" : "videos"}
            </p>
            <h2 className="text-3xl font-extrabold wrap-anywhere lg:text-4xl">{name}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              look="play"
              icon={Play}
              disabled={!ready || playable.length === 0}
              onClick={() => playVideos(playable)}
            >
              Play
            </Button>
            <Button
              look="plain"
              icon={ListPlus}
              disabled={!ready || playable.length === 0}
              onClick={() => addVideos(playable)}
            >
              Add to queue
            </Button>
            <div className="flex">
              <IconButton icon={Pencil} label="Rename" onClick={() => setOpen("rename")} />
              <IconButton
                icon={Trash2}
                label="Delete playlist"
                className="text-accent-ink"
                onClick={() => setOpen("delete")}
              />
            </div>
          </div>
        </div>
      </div>
      <div>
        {videos.length === 0 && (
          <Empty icon={ListMusic} title="This playlist is empty">
            In{" "}
            <Link to="/room/find" className="underline">
              Find
            </Link>
            , press Select, tick videos, and choose “Add to playlist”.
          </Empty>
        )}
        <SortableList
          id="playlist"
          items={videos}
          keyOf={keyOf}
          titleOf={videoTitle}
          disabled={false}
          onMove={move}
          renderRow={row}
        />
      </div>
      {open === "rename" && (
        <Dialog title="Rename playlist" onClose={() => setOpen(null)}>
          <NameForm
            name={name}
            action="Rename"
            icon={Check}
            busy={change.isPending}
            error={null}
            onName={(next) => change.mutate({ name: next.trim() })}
          />
        </Dialog>
      )}
      {open === "delete" && (
        <Dialog title="Delete this playlist?" onClose={() => setOpen(null)}>
          <p>Its videos stay in the library. This cannot be undone.</p>
          <DialogAction>
            <Button
              look="danger"
              icon={Trash2}
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              Delete
            </Button>
          </DialogAction>
        </Dialog>
      )}
    </div>
  );
}

function changed(playlist: Playlist, input: ChangePlaylistInput): Playlist {
  if ("name" in input) return { ...playlist, name: input.name };
  if ("add" in input || "replace" in input) return playlist;
  const id = "move" in input ? input.move : input.remove;
  const moving = playlist.videos.find((video) => video.id === id);
  const videos = playlist.videos.filter((video) => video.id !== id);
  if ("move" in input && moving) {
    const before = videos.findIndex((video) => video.id === input.before);
    videos.splice(before < 0 ? videos.length : before, 0, moving);
  }
  return { ...playlist, videos };
}
