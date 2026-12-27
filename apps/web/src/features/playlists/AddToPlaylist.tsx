import { MAX_PLAYLIST_NAME, type PlaylistResult } from "@pqu/shared";
import { Plus } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "../../app/api";
import { playlistsQuery } from "../../app/queries";
import { showToast } from "../../live/roomStore";
import Dialog from "../../ui/Dialog";
import LoadProblem from "../../ui/LoadProblem";
import { savedText } from "../find/saveVideos";
import NameForm from "./NameForm";

type Props = {
  videoIds: string[];
  /** Suggested for a new playlist. */
  name?: string | undefined;
  onClose: () => void;
  onDone: () => void;
};

/** Asks which playlist, or makes a new one. */
export default function AddToPlaylist({ videoIds, name, onClose, onDone }: Props) {
  const { data, error, refetch } = useQuery(playlistsQuery);
  const add = useMutation({
    mutationFn: async (to: { id: string } | { name: string }) =>
      "id" in to
        ? (
            await api<{ result: PlaylistResult }>("PATCH", `/playlists/${to.id}`, {
              add: videoIds,
            })
          ).result
        : api<PlaylistResult>("POST", "/playlists", { name: to.name, videoIds }),
    onSuccess: (result) => {
      showToast(savedText(result, "the playlist"));
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      onDone();
    },
  });

  return (
    <Dialog title="Add to playlist" onClose={onClose}>
      {error && !data && <LoadProblem error={error} retry={refetch} />}
      {data && data.length > 0 && (
        <ul className="max-h-60 overflow-y-auto">
          {data.map((playlist) => (
            <li key={playlist.id}>
              <button
                type="button"
                disabled={add.isPending}
                onClick={() => add.mutate({ id: playlist.id })}
                className="min-h-11 w-full truncate rounded-lg px-3 text-left hover:bg-hover disabled:opacity-50"
              >
                {playlist.name} ({playlist.count.toLocaleString("en")})
              </button>
            </li>
          ))}
        </ul>
      )}
      <h3 className="font-semibold">New playlist</h3>
      <NameForm
        name={name?.slice(0, MAX_PLAYLIST_NAME) ?? ""}
        action="Create and add"
        icon={Plus}
        busy={add.isPending}
        error={add.error}
        onName={(chosen) => add.mutate({ name: chosen })}
      />
    </Dialog>
  );
}
