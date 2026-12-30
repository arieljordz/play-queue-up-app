import type { PlaylistResult } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { api } from "../../app/api";
import Dialog from "../../ui/Dialog";
import NameForm from "./NameForm";

/** Asks for a name, creates the playlist, and opens it. */
export default function NewPlaylist({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const create = useMutation({
    mutationFn: (name: string) => api<PlaylistResult>("POST", "/playlists", { name }),
    onSuccess: ({ id }) => {
      onClose();
      void navigate(`/room/playlists/${id}`);
    },
  });
  return (
    <Dialog title="New playlist" onClose={onClose}>
      <NameForm
        action="Create"
        icon={Plus}
        busy={create.isPending}
        error={create.error}
        onName={(name) => create.mutate(name)}
      />
    </Dialog>
  );
}
