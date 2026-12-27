import type { Video } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { api, queryClient } from "../../app/api";
import { favoritesQuery } from "../../app/queries";
import { showToast } from "../../live/roomStore";
import Button from "../../ui/Button";
import IconButton from "../../ui/IconButton";
import { videoTitle } from "../queue/VideoLabel";

/** Whether a video is one of the room's favorites, and how to change that. */
function useFavorite(video: Video) {
  const { data: isFavorite } = useQuery({
    ...favoritesQuery,
    select: (favorites) => favorites.has(video.id),
  });
  const change = useMutation({
    mutationFn: (wanted: boolean) => api("PATCH", `/library/${video.id}`, { isFavorite: wanted }),
    // Shown at once. The answer, or another device's change, then corrects it.
    onMutate: async (wanted) => {
      const { queryKey } = favoritesQuery;
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, (old) => {
        const next = new Set(old);
        if (wanted) next.add(video.id);
        else next.delete(video.id);
        return next;
      });
    },
    onError: (error) => showToast(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["library"] }),
  });
  return {
    "aria-pressed": isFavorite ?? false,
    disabled: isFavorite === undefined || change.isPending,
    onClick: () => change.mutate(!isFavorite),
  };
}

export default function FavoriteButton({ video }: { video: Video }) {
  return (
    <IconButton
      icon={Star}
      label={`${videoTitle(video)}: favorite`}
      {...useFavorite(video)}
      // Gold is pale on white, so the outline stays dark.
      className="aria-pressed:bg-transparent! aria-pressed:text-ink! aria-pressed:[&_svg]:fill-star"
    />
  );
}

/** The same with words, for a menu. */
export function FavoriteChoice({ video, className = "" }: { video: Video; className?: string }) {
  return (
    <Button
      look="plain"
      icon={Star}
      {...useFavorite(video)}
      className={`aria-pressed:[&_svg]:fill-star ${className}`}
    >
      Favorite
    </Button>
  );
}
