# Product spec

Rule IDs (such as Q3) are used in the roadmap and should be used in test names.

## Main flow

1. The TV or laptop enters a room and opens the player.
2. People scan a QR code, enter the room's PIN, and are in.
3. They find videos and add them. The player works through the queue.
4. Anyone in the room can pause, skip, reorder or change the volume.

## Rooms

- **R1** The first screen shows the rooms: name, avatar and connected devices. The room this device is signed in to comes first, apart from the others, and opens without the PIN. An avatar is a white line icon, like the app's other icons, on a color of its own.
- **R2** Entering needs the room's PIN, exactly 4 digits. The last digit enters by itself. Only the PIN's hash is stored.
- **R3** Five wrong PINs lock the room's sign-in for 15 minutes. Twenty-five from one address lock that address for 15 minutes.
- **R4** A device stays signed in for 30 days.
- **R5** Invite shows a QR code and link that open the room's PIN screen directly.
- **R6** Changing the PIN or deleting the room signs its devices out at once, with an explanation.
- **R7** A person can give a name when entering. It is optional, remembered on the device, and can be changed in the room. Names are not checked: two people can use the same one.

## Admin

- **A1** One admin password for the app. Setting it the first time needs a setup code from the server's settings.
- **A2** The admin creates, edits and deletes rooms, up to 20. Deleting a room deletes everything in it.
- **A3** The admin is signed out after 1 hour, or on leaving the admin page, except on a device that is not asked for the password (A6). Wrong passwords have the same limits as R3.
- **A4** The admin password is asked in a popup over the current page. Closing it changes nothing. The admin page opens only after signing in, or directly on a device that is not asked (A6). A shield icon leads to it.
- **A5** The admin page has five tabs: Rooms, Library, Usage (A7), Backup (A8) and Features (A6). Library manages any room's library without entering the room: search, select, delete, copy to other rooms, and clear. Copying skips videos that are already there, adds what fits (L5), does not copy favorites, and says what happened in each room.
- **A6** Features has a switch, "Ask for the admin password on this device". It is on at first. Turning it off needs the password, and then this device opens the admin page without it, until 30 days pass without using it. Other devices are still asked. Turning it on again works at once. Changing the password always needs the current one, and makes every device ask again.
- **A7** Usage shows today's YouTube searches out of the daily limit, when counting starts again, each room's searches out of its limit, the last 14 days, and the other YouTube calls. It warns from 10 searches left, and says so when YouTube itself refused a search. Repeated searches that came from the cache are not counted. The limits are changed on the server.
- **A8** Backup downloads all rooms with their PINs, queues, libraries and playlists as one file, and restores such a file. Both ask for the admin password, also on a device that is not asked for it (A6). A restore first checks the whole file, shows what is in it next to what is there now, downloads a backup of how things are now, and has the admin type RESTORE. Then it replaces everything, or nothing if something goes wrong. Every device is signed out of its room and told why. The admin password, the admin's sign-ins and the YouTube usage stay as they are.

## Queue

- **Q1** The first item is playing. The rest are "Up next".
- **Q2** Adding puts videos at the end. The same video can be queued more than once (Q19).
- **Q3** Everything added to the queue is also saved to the room's library.
- **Q4** Up-next items can be reordered. Nothing can be placed in front of the playing item.
- **Q5** "Play now" moves an item to the front and starts it. The interrupted video becomes the next one.
- **Q6** Next, remove, clear and shuffle. Shuffle leaves the playing item alone.
- **Q7** Remove, clear and shuffle act at once and offer Undo. Only clear asks first.
- **Q8** Repeat plays the current video again. Next still moves on.
- **Q9** Pause, repeat, volume and mute belong to the room and work from any device. The speaker opens a slider beside it under the mouse, with the keyboard, or by a tap. Clicking it mutes, and unmuting brings back the level from before.
- **Q10** Every device shows the elapsed time and length of the playing video.
- **Q11** A queue holds up to 1,000 items. Adding more keeps what fits and says how many were left out.
- **Q12** Two people changing the queue at the same moment never lose each other's changes.
- **Q13** A queue item shows the name of who added it, if they gave one. The library does not.
- **Q14** "Take turns" is a switch of the room. It is off at first, and anyone in the room can change it.
- **Q15** While it is on, added videos are placed so that devices alternate, instead of at the end (Q2). It counts devices, not names. Switching it on moves nothing that is already queued. Moving, "Play now" and shuffle still work, and a playlist's "Play" still replaces the queue.
- **Q16** The bar with the elapsed time moves the video, from any device: by dragging, tapping, or with the arrow keys, 5 seconds each. The video moves once the bar is let go. Without a player, the next one starts there. The line of the small player on phones (T6) only shows the time.
- **Q17** Previous starts the video again. In its first 3 seconds it goes back to the last one that ended or was skipped with Next, up to 50 of them, and the interrupted one comes next. What was removed or cleared does not come back this way. When two people press it together, it goes back once.
- **Q18** "Autoplay" is a switch of the room, on at first. While it is on and nothing is up next, the server adds one of the 10 most recommended videos (L9) of the room's library that is not among the last 50 played, or else the one played longest ago. It is ready before the playing one ends, marked "Autoplay", and what people add goes in front of it. Removing it brings another. Switching it off takes it away. It uses no YouTube searches. A cleared queue stays empty.
- **Q19** Adding one video that is already playing or up next does not add it at once: a message says so and offers "Add anyway". What autoplay has ready does not count. Adding several at once, "Play now" and "Play next" never ask.

## Player

- **P1** One device plays a room at a time. Another can take over, and the first stops at once.
- **P2** A player that disappears loses its place after 90 seconds. One that said it was going to the background keeps it for 12 hours, because phones suspend background pages.
- **P3** The player can run in its own browser tab, or inside the app. Inside the app it stays visible, docked and small, while other screens are used.
- **P4** It moves on by itself when a video ends, also in a background browser tab, and restarts itself if stuck. Being out of view never pauses it: only a person does. Phones may still pause it themselves.
- **P5** If the connection drops, playback continues through the queue it already has.
- **P6** Taking over or reloading continues the video where it was.
- **P7** Pausing with YouTube's own controls pauses the room.
- **P8** The screen stays on while playing. Lock-screen controls offer play, pause, previous and next.
- **P9** A video that turns out to be unplayable is skipped, with a message. When YouTube refuses it for good, the message offers another version (F10), which then plays next, also while taking turns (Q15).
- **P10** Messages such as "Up next" appear beside the video, never over it.
- **P11** In its own tab the player fills the window, with one bar of controls. "Up next" shows where the video leaves room: beside it in a wide window, below it on an upright phone. A button fills the whole screen, where the browser allows it.
- **P12** While the queue is empty, the player's own tab shows a large QR code in place of the video. It opens the room's PIN screen, like the one in Invite (R5), and does not contain the PIN. It goes away when a video is added. The bar of controls stays as it is.

## Home

- **H1** A room opens on Home. It shows the last videos played, the first of the recommended ones (L9), and their YouTube channels. A channel shows its profile picture, or one of its videos if there is none, and opens its videos in Find. It uses no YouTube searches. On wide screens the playing video is at the top, with a large play button.
- **H2** Pressing a video on Home plays it at once, and the interrupted one comes next (Q5). + adds it to the end of the queue.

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
- **F9** "Karaoke" and "Lyrics" search YouTube for what is typed plus that word, unless it is already there. Each is a normal search (F2, F8).
- **F10** "Find another version" is offered for a video that cannot be played in the app: from a pasted link, in the library, in a playlist, and when the player skipped it. It shows up to five other uploads, by title and then by the closest length, and a person chooses. It looks in the library and in the last 24 hours' searches. Only "Search YouTube" in the popup uses a search. What is chosen goes to the queue for a link, to the library beside the blocked one, or in the blocked one's place in that playlist (Y4). Videos removed from YouTube and live ones have no such button. Blocked videos in a pasted playlist or channel are only counted.
- **F11** "Open on YouTube" is offered for the same videos, and for live ones, but only in the browser that plays the room. It pauses the room and opens a new tab. Nothing tells the app when that video ends, so a person presses play again.

## Library

- **L1** Views: all, favorites, and recently played.
- **L2** Sort by recommended (L9), which is the default, by date added, or by title. Recently played always shows the last played first. Search matches every typed word in the title or channel, in any order (L10).
- **L3** Queue one video, or everything shown. More than 25 asks first.
- **L4** Anyone in the room can select videos, to queue them or add them to a playlist. Only the admin deletes them (A5). They also leave the room's playlists.
- **L5** Up to 20,000 videos per room. The list loads as it scrolls.
- **L6** Queue items can be made favorites too, and every device shows it at once. If the video was deleted from the library, this saves it again.
- **L7** Find shows videos as a list or a grid. Each device remembers its choice. Until then, wide screens show a grid and others a list. Pictures are cut to squares in lists and wide in a grid. A list has one column, two where the titles still have room, and three on very wide screens.
- **L8** On phones the search box stays in view while the list scrolls. So do the buttons for selected videos. A new search or filter starts at the top.
- **L9** "Recommended" shows every video, in an order made from what the room does. Favorites, videos played often, and others of their channels come first. Newly added ones are near the top for a day. Those played in the last two days, or often skipped in their first 30 seconds, come later. Some chance, new every day, brings back forgotten ones. Videos that cannot be played come last. It is the same for everyone in the room apart from when each device made its list, and it uses no YouTube searches. Nothing moves while someone looks at the list, and what is added meanwhile goes in front. A new order is made when the app is opened, when someone comes back to the library after 10 minutes, or by choosing "Recommended" again. The admin's Library has no such order.
- **L10** Searching ignores capitals, accents and punctuation: "thats" finds "That’s", "acdc" finds "AC/DC", and "hiphop", "hip-hop" and "hip hop" find the same. "&" is the same as "and". Only when nothing has the typed words, typing mistakes are forgiven: one in words of 5 letters or more, two from 8 letters. A mistake is a wrong, missing or extra letter, or two swapped ones. Words with numbers in them must be right. The list then says that it shows close matches, and "Queue all" and selecting use what it shows. The order stays the chosen one. The same goes for the admin's Library and for the title words of a pasted playlist or channel (F5), but not for searching YouTube.

## Playlists

- **Y1** Create, rename, reorder and delete playlists of library videos: up to 200 per room, 1,000 videos each.
- **Y2** "Play" replaces the queue and offers Undo. "Add to queue" appends.
- **Y3** Changing the queue never changes the playlist.
- **Y4** Another version (F10) takes the place of a blocked video, in that playlist only. If it is in the playlist already, the blocked one just leaves. The blocked one stays in the library.

## App

- **T1** Phones get a bottom tab bar: Home, Find, Queue and Playlists. Wide screens have a sidebar with the pages, the room's playlists, Favorites and Recently played as shortcuts, and the room itself. The queue is beside the other content. Without room for words, the sidebar shows icons.
- **T2** Dark and light themes. It is dark until the user chooses light, or to follow the device. The player in its own tab is always dark.
- **T3** Installable. Without a connection it opens and says it is offline.
- **T4** Usable with a keyboard and screen reader, including reordering. Whatever dragging does can also be done with taps.
- **T5** The colors are shared names in `apps/web/src/index.css`: warm near-black panels, or white ones, with coral. Coral marks what is playing, the open tab on phones, favorites and the focus, and warns before something destructive. What is chosen, such as a filter, is white on dark or dark on white. Solid coral buttons are for the large play buttons on Home and in a playlist, for opening a room, and for confirming something destructive. The letters are Figtree, which the app serves itself. The logo keeps its own colors.
- **T6** On phones, every page but Queue shows the playing video above the tabs, with pause and next.
- **T7** On wide screens the sidebar, the page and the queue are panels that scroll by themselves, above one bar with the playing video and its controls. The search box stays above every page: typing in it opens Find, and Ctrl K or ⌘ K goes to it. The queue can be hidden, except on the page that plays the video. The room uses the full width.
- **T8** Every button with words also has an icon, except the library's filters, and the same action always has the same one. Popups close with an ✕, and their main button is at the bottom right. The ⋮ menus are lists of choices, as wide as the popup.
- **T9** Only what is used all the time is in view. Sorting, list or grid, Select and "Queue all" are in the library's menu, "Take turns", "Autoplay" and clearing in the queue's, and the name, theme, admin, installing, support, all rooms, privacy and leaving in the room's menu.
- **T10** In a row of the library only + always shows. With a mouse, the star, the handle and ⋮ appear on the row under it or with the Tab key, and favorites keep their star, except in the Favorites view. On touch screens the handle and ⋮ always show, and the star is in the ⋮ menu.
- **T11** "Support" in the menu at the top opens a popup with the owner's InstaPay QR code, their partly hidden name, and a button that saves the picture, because a phone cannot scan its own screen. Anyone who can open the app can see it, also without a PIN. It never opens by itself and is not in the player's own tab. To change it, replace `apps/web/src/features/support/instapay-qr.jpg` and scan the new one with a bank app.
- **T12** The first screen and the PIN page look like a room's Home: the same letters, cards and, on wide screens, a panel that fills the window.
- **T13** "Install app" in the menu opens the browser's own install window. Where a page cannot open one, as on iPhones, it shows the steps for that browser. It is not shown in the installed app, and nothing about installing opens by itself.

## Left out on purpose

These exist in the old app. Any can come back; say which.

| Left out | Instead |
| --- | --- |
| Feature flags (10 switches) | Good defaults, and one switch (A6). Each switch doubles what must be tested |
| Saved lists, sharing them between rooms, and "My Searches" | Import a playlist or channel straight into the library (F4), and copy it to other rooms (A5) |
| Import by title search, and oldest first | The normal search. These used the most quota |
| Videos that only play on youtube.com, with their timer and second tab | They are not offered (F7). Another version is (F10), or opening them by hand (F11) |
| YouTube cost estimates, and quota meters in rooms | A simple warning when searches run low (F8), and the admin's Usage tab (A7) |
| Restoring one room, scheduled backups, and clearing the database | A backup of everything, by hand (A8), and clearing one library (A5) |
| Full library copy on every device for offline use | The server searches it. Playing needs a connection anyway |
| Five ready-made rooms, room descriptions, unique PINs | The admin creates what is needed |
| Support page | A popup in the menu (T11) |
