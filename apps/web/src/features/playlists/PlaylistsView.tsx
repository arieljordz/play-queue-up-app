import { useQuery } from "@tanstack/react-query";
import { ListMusic, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { playlistsQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import Cover from "./Cover";
import NewPlaylist from "./NewPlaylist";
import OnePlaylist from "./OnePlaylist";

/** The room's playlists, or the opened one. */
export default function PlaylistsView() {
  const { id } = useParams();
  return id ? <OnePlaylist key={id} id={id} /> : <AllPlaylists />;
}

function AllPlaylists() {
  const { data, error, refetch } = useQuery(playlistsQuery);
  const [creating, setCreating] = useState(false);

  if (!data) {
    if (error) return <LoadProblem error={error} retry={refetch} />;
    return <p role="status">Loading the playlists…</p>;
  }
  return (
    <div className="space-y-5 lg:pt-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-3xl font-extrabold lg:text-4xl">Playlists</h2>
        <Button icon={Plus} onClick={() => setCreating(true)}>
          New playlist
        </Button>
      </div>
      {data.length === 0 && (
        <Empty icon={ListMusic} title="No playlists yet">
          Make one here, or select videos in Find and add them to a playlist.
        </Empty>
      )}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
        {data.map(({ id, name, count, thumbnailUrls }) => (
          <li key={id}>
            <Link
              to={`/room/playlists/${id}`}
              className="block rounded-2xl hover:bg-hover lg:-m-2 lg:p-2"
            >
              <span className="block overflow-hidden rounded-xl">
                <Cover urls={thumbnailUrls} />
              </span>
              <span className="block py-2">
                <span className="line-clamp-2 font-bold break-words">{name}</span>
                <span className="text-sm text-muted">
                  {count.toLocaleString("en")} {count === 1 ? "video" : "videos"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {creating && <NewPlaylist onClose={() => setCreating(false)} />}
    </div>
  );
}
