import { z } from "zod";

export type Video = {
  id: string;
  /** Empty when YouTube no longer has the video. */
  title: string;
  channelTitle: string;
  /** The channel's profile picture. Empty if there is none, missing if not asked for yet. */
  channelPictureUrl?: string;
  thumbnailUrl: string;
  durationSec: number;
  /** Whether it can be played in the app, as far as is known. */
  playable: boolean;
};

export const videoId = z.string().regex(/^[\w-]{11}$/);
