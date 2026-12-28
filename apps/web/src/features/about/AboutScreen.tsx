import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api } from "../../app/api";
import { useTitle } from "../../ui/useTitle";

const Out = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={to} target="_blank" rel="noreferrer" className="underline">
    {children}
  </a>
);

/** What YouTube requires every app that uses it to say, and what this one stores. */
export default function AboutScreen() {
  useTitle("About and privacy");
  const { data } = useQuery({
    queryKey: ["about"],
    queryFn: () => api<{ contact: string | null }>("GET", "/about"),
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">About and privacy</h1>
      <p>
        Play Queue Up lets people in a room line up YouTube videos and play them on one screen. It
        is not made by YouTube or Google.
      </p>
      <h2 className="text-lg font-semibold">YouTube</h2>
      <p>
        This app uses YouTube API Services. By using it, you agree to the{" "}
        <Out to="https://www.youtube.com/t/terms">YouTube Terms of Service</Out>. Google explains
        what it does with data in its{" "}
        <Out to="https://policies.google.com/privacy">Privacy Policy</Out>.
      </p>
      <p>
        Videos play in YouTube&apos;s own player. On the device that plays, YouTube and its
        advertisers can store cookies and see what is watched, as on youtube.com. Words you search
        YouTube for, and links you paste, are sent to YouTube by the server, without anything about
        you.
      </p>
      <h2 className="text-lg font-semibold">What the app stores</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          For each room: its name, queue, library, favorites, playlists and what was played last.
          Everyone with the room&apos;s PIN can see and change these. Deleting the room deletes
          them.
        </li>
        <li>
          Titles, channels, pictures and lengths of videos, from YouTube. They are renewed or
          deleted within 30 days.
        </li>
        <li>
          With each video in the queue, a code for the device that added it, so that devices can
          take turns. It leaves the queue with the video.
        </li>
        <li>Words that were searched for, for one day.</li>
        <li>
          One cookie that keeps your device in its room for up to 30 days, or until you press Leave.
          It is needed for the app to work. The admin has another one, for an hour, or for 30 days
          on a device that is not asked for the password. The theme you choose, and whether videos
          show as a list or a grid, stay on your device.
        </li>
        <li>
          Your name, only if you give one. It is kept on your device, and in the queue with each
          video you add, where everyone in the room can see it, until that video leaves the queue.
        </li>
        <li>
          After a wrong PIN or password, your internet address, for 15 minutes, to stop guessing.
        </li>
      </ul>
      <p>
        There are no accounts or email addresses, and no advertising or tracking by this app.
        Nothing is sold or shared.
      </p>
      <p>
        Support, in the menu, only shows a QR code. Whoever pays does so in their own bank&apos;s
        app. This app does not see or store payments.
      </p>
      <h2 className="text-lg font-semibold">Questions</h2>
      <p>
        {data?.contact
          ? `Contact: ${data.contact}`
          : "Ask the person who gave you the room's PIN, who can also delete the room."}
      </p>
    </div>
  );
}
