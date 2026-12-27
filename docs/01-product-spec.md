# Product spec

Rule IDs (such as Q3) are used in the roadmap and should be used in test names.

## Main flow

1. The TV or laptop enters a room and opens the player.
2. People scan a QR code, enter the room's PIN, and are in.
3. They find videos and add them. The player works through the queue.
4. Anyone in the room can pause, skip, reorder or change the volume.

## Rooms

- **R1** The first screen shows the rooms: name, avatar and connected devices.
- **R2** Entering needs the room's PIN, 4 to 8 digits. Only its hash is stored.
- **R3** Five wrong PINs lock the room's sign-in for 15 minutes. Twenty-five from one address lock that address for 15 minutes.
- **R4** A device stays signed in for 30 days.
- **R5** Invite shows a QR code and link that open the room's PIN screen directly.
- **R6** Changing the PIN or deleting the room signs its devices out at once, with an explanation.

## Admin

- **A1** One admin password for the app. Setting it the first time needs a setup code from the server's settings.
- **A2** The admin creates, edits and deletes rooms, up to 20. Deleting a room deletes everything in it.
- **A3** The admin is signed out after 1 hour, or on leaving the admin page. Wrong passwords have the same limits as R3.

## Queue

- **Q1** The first item is playing. The rest are "Up next".
- **Q2** Adding puts videos at the end. The same video can be queued more than once.
- **Q3** Everything added to the queue is also saved to the room's library.
- **Q4** Up-next items can be reordered. Nothing can be placed in front of the playing item.
- **Q5** "Play now" moves an item to the front and starts it. The interrupted video becomes the next one.
- **Q6** Next, remove, clear and shuffle. Shuffle leaves the playing item alone.
- **Q7** Remove, clear and shuffle act at once and offer Undo. Only clear asks first.
- **Q8** Repeat plays the current video again. Next still moves on.
- **Q9** Pause, repeat, volume and mute belong to the room and work from any device.
- **Q10** Every device shows the elapsed time and length of the playing video.
- **Q11** A queue holds up to 1,000 items. Adding more keeps what fits and says how many were left out.
- **Q12** Two people changing the queue at the same moment never lose each other's changes.

## Player

- **P1** One device plays a room at a time. Another can take over, and the first stops at once.
- **P2** A player that disappears loses its place after 90 seconds. One that said it was going to the background keeps it for 12 hours, because phones suspend background pages.
- **P3** The player can run in its own browser tab, or inside the app. Inside the app it stays visible, docked and small, while other screens are used.
- **P4** It moves on by itself when a video ends, also in a background browser tab, and restarts itself if stuck. Being out of view never pauses it: only a person does. Phones may still pause it themselves.
- **P5** If the connection drops, playback continues through the queue it already has.
- **P6** Taking over or reloading continues the video where it was.
- **P7** Pausing with YouTube's own controls pauses the room.
- **P8** The screen stays on while playing. Lock-screen controls offer play, pause and next.
- **P9** A video that turns out to be unplayable is skipped, with a message.
- **P10** Messages such as "Up next" appear beside the video, never over it.

## Finding videos

One box does everything. How it works is in [architecture](02-architecture.md#finding-videos-on-youtube).

- **F1** Typing filters the room's library immediately.
- **F2** Pressing Enter, or "Search YouTube", searches YouTube. It never searches YouTube while typing.
- **F3** Pasting a video link shows that video, ready to add. It does not use a search.
- **F4** Pasting a playlist or channel link lists its videos, to add all or some to the library, the queue or a playlist.
- **F5** For a channel: newest first, up to 2,000 videos, with an optional filter on title words. Shorts are left out unless asked for.
- **F6** On Android, with the app installed, a video can be sent from the YouTube app with its Share button.
- **F7** Only videos that can play in the app are offered. Results show length and channel.
- **F8** When few searches are left for the day, the app says so and suggests pasting a link.

## Library

- **L1** Views: all, favorites, and recently played.
- **L2** Sort by title or by date added. Search matches every typed word in the title or channel, in any order.
- **L3** Queue one video, or everything shown. More than 25 asks first.
- **L4** Select and delete videos. They also leave the room's playlists.
- **L5** Up to 20,000 videos per room. The list loads as it scrolls.

## Playlists

- **Y1** Create, rename, reorder and delete playlists of library videos: up to 200 per room, 1,000 videos each.
- **Y2** "Play" replaces the queue and offers Undo. "Add to queue" appends.
- **Y3** Changing the queue never changes the playlist.

## App

- **T1** Phones get a bottom tab bar. Wide screens show the queue beside the other content.
- **T2** Light and dark themes, following the device until the user chooses.
- **T3** Installable. Without a connection it opens and says it is offline.
- **T4** Usable with a keyboard and screen reader, including reordering.

## Left out on purpose

These exist in the old app. Any can come back; say which.

| Left out | Instead |
| --- | --- |
| Feature flags (10 switches) | Good defaults. Each switch doubles what must be tested |
| Saved lists, sharing them between rooms, and "My Searches" | Import a playlist or channel straight into the library (F4) |
| Import by title search, and oldest first | The normal search. These used the most quota |
| Videos that only play on youtube.com, with their timer and second tab | They are not offered (F7) |
| YouTube quota meters and cost estimates | A simple warning when searches run low (F8) |
| Backup, restore and clear inside the app | A backup command run by the owner, away from the public site |
| Full library copy on every device for offline use | The server searches it. Playing needs a connection anyway |
| Five ready-made rooms, room descriptions, unique PINs | The admin creates what is needed |
| Support page | Nothing |
