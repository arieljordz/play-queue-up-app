import type { PlaylistResult } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ListMusic } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../app/api";
import { playlistsQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import NameForm from "./NameForm";
import OnePlaylist from "./OnePlaylist";

/** The room's playlists, or the opened one. */
export default function PlaylistsView() {
  const { id } = useParams();
  return id ? <OnePlaylist key={id} id={id} /> : <AllPlaylists />;
}

/** Four pictures, or one when there are fewer. */
function Cover({ urls }: { urls: string[] }) {
  if (urls.length === 0) {
    return (
      <span className="flex aspect-video items-center justify-center bg-raised text-muted">
        <ListMusic aria-hidden className="size-8" />
      </span>
    );
  }
  const shown = urls.length < 4 ? urls.slice(0, 1) : urls;
  return (
    <span className={`grid aspect-video bg-raised ${shown.length > 1 ? "grid-cols-2" : ""}`}>
      {shown.map((url) => (
        <img
          key={url}
          src={url}
          alt=""
          loading="lazy"
          className="aspect-video w-full object-cover"
        />
      ))}
    </span>
  );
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
        <Empty icon={ListMusic} title="No playlists yet">
          Make one here, or select videos in Find and add them to a playlist.
        </Empty>
      )}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {data.map(({ id, name, count, thumbnailUrls }) => (
          <li key={id}>
            <Link
              to={`/room/playlists/${id}`}
              className="block overflow-hidden rounded-xl border border-line bg-surface hover:bg-hover"
            >
              <Cover urls={thumbnailUrls} />
              <span className="block p-3">
                <span className="line-clamp-2 font-medium break-words">{name}</span>
                <span className="text-sm text-muted">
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
