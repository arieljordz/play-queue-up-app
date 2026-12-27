import type { PlaylistResult } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../app/api";
import { playlistsQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import LoadProblem from "../../ui/LoadProblem";
import NameForm from "./NameForm";
import OnePlaylist from "./OnePlaylist";

/** The room's playlists, or the opened one. */
export default function PlaylistsView() {
  const { id } = useParams();
  return id ? <OnePlaylist key={id} id={id} /> : <AllPlaylists />;
}

function AllPlaylists() {
  const { data, error, refetch } = useQuery(playlistsQuery);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const create = useMutation({
    mutationFn: (name: string) => api<PlaylistResult>("POST", "/playlists", { name }),
    onSuccess: ({ id }) => navigate(`/room/playlists/${id}`),
  });

  if (!data) {
    if (error) return <LoadProblem error={error} retry={refetch} />;
    return <p role="status">Loading the playlists…</p>;
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Playlists</h2>
        <Button onClick={() => setCreating(true)}>New playlist</Button>
      </div>
      {data.length === 0 && (
        <p>None yet. Make one here, or choose videos in Find and add them to a playlist.</p>
      )}
      <ul className="space-y-2">
        {data.map(({ id, name, count, thumbnailUrl }) => (
          <li key={id}>
            <Link
              to={`/room/playlists/${id}`}
              className="flex items-center gap-3 rounded-xl bg-neutral-100 p-3 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              <img
                src={thumbnailUrl || undefined}
                alt=""
                loading="lazy"
                className="aspect-video w-20 shrink-0 rounded bg-neutral-300 object-cover dark:bg-neutral-800"
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">{name}</span>
                <span className="text-sm text-neutral-600 dark:text-neutral-400">
                  {count.toLocaleString("en")} {count === 1 ? "video" : "videos"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {creating && (
        <Dialog title="New playlist" onClose={() => setCreating(false)}>
          <NameForm
            action="Create"
            busy={create.isPending}
            error={create.error}
            onName={(name) => create.mutate(name)}
          />
        </Dialog>
      )}
    </div>
  );
}
