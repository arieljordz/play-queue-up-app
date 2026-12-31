# Roadmap

Each phase ends with something that works on Render. Finish a phase's "done when" list before starting the next. Rule IDs refer to the [product spec](docs/01-product-spec.md).

| Phase | Result |
| --- | --- |
| 0. Foundations | The empty monorepo, deployed, with the two big risks tested |
| 1. Rooms | People can enter rooms |
| 2. Live queue | Several devices share one queue |
| 3. Player | The queue plays |
| 4. Find and library | Videos can be found and kept. **First usable version** |
| 5. Playlists | Playlists |
| 6. Finish | Installable, comfortable on every screen, ready to launch |
| 7. Colors | The old app's palette, in both themes |
| 8. Screens | Restyled screens, and favorites in the queue |
| 9. Quick search | Karaoke and lyrics in one tap |
| 10. Names | Who added what |
| 11. Taking turns | One person cannot fill the queue |
| 12. Easier on every screen | Comfortable from small phones to a TV |
| 13. Admin tabs | The admin manages every room's library |
| 14. Trusted devices | The admin's own device opens the admin page without the password |
| 15. YouTube usage | The admin sees how much of the daily limit is used |
| 16. A calmer room | Only what is used all the time is in view |
| 17. Videos that play only on YouTube | A blocked video has another version, or a link |
| 18. Backup and restore | The admin can go back to an earlier state |

Phases 7 to 11 are enhancements. They do not wait for the trials on real devices that are still open in phases 0 and 3.

## Phase 0: Foundations

- [x] Monorepo with `apps/web`, `apps/server`, `packages/shared`, and the root scripts
- [x] TypeScript, linting, tests, and automatic checks on every push
- [x] The server serves the web app and `/api/health`
- [x] `.env.example`
- [x] Deploy by hand with the [Render guide](docs/04-deploy-to-render.md), and correct the guide where needed
- [ ] **Trial 1:** two devices in a room follow each other on Render, also after a restart
- [ ] **Trial 2:** the player plays three videos in a row in a background tab, and is tried on a real iPhone and Android phone

**Done when** both trials have written [results](docs/trials.md). If one fails, change the design first.

## Phase 1: Rooms

- [x] Database connection and indexes
- [x] Admin setup, sign-in, password change (A1, A3)
- [x] Manage rooms (A2)
- [x] Room list, PIN entry, sessions, invite (R1, R2, R4, R5)
- [x] Attempt limits and signing devices out (R3, R6)

**Done when** 50 wrong PINs sent at once lock the room, and changing a PIN signs a second device out at once.

## Phase 2: Live queue

- [x] Queue rules in `packages/shared`, written with their tests (Q1 to Q9, Q11)
- [x] Commands, saving with a revision check, events (Q12)
- [x] Browser store: instant response, waiting commands, resync
- [x] Queue screen with dragging, controls and Undo

**Done when** random command sequences leave every device identical, two people adding at once both keep their videos, and a device that was offline catches up without a reload.

*Test videos come from a small fixed list until phase 4.*

## Phase 3: Player

- [x] YouTube wrapper: moving on, background tab, restarting when stuck (P4, P7, P9)
- [x] Lease and takeover (P1, P2)
- [x] Progress on every device, and continuing where it was (Q10, P5, P6)
- [x] Own tab, or docked in the app (P3, P10)
- [x] Screen stays on, lock-screen controls (P8)
- [ ] Tried on a real iPhone, Android phone and TV browser

**Done when** a 10-video queue plays to the end in a background tab, taking over stops the first device within 2 seconds, and a server restart does not interrupt the video.

## Phase 4: Find and library

- [x] Tabs inside the room page, so the docked player keeps playing while they are used (P3)
- [x] Report started and unplayable videos to the library
- [x] YouTube service: all calls, usage counting, `videos` records, refresh job
- [x] Link reader: videos, playlists, channels (F3 to F5)
- [x] YouTube search with cache and room limits (F2, F7, F8)
- [x] Library: views, sorting, search, favorites, queue all, delete (F1, L1 to L5)

**Done when**

- Pasting a link and adding it takes no search from the daily limit.
- The same search made twice in a day uses one.
- A 20,000-video library answers a search in under half a second on Render.
- The YouTube key is nowhere in the built browser files.

## Phase 5: Playlists

- [x] Create, edit, reorder, delete (Y1)
- [x] Play, add to queue, add a whole YouTube playlist (Y2, Y3)

**Done when** changes appear on a second device without a reload.

## Phase 6: Finish

- [x] Phone and wide layouts, themes (T1, T2)
- [x] Installable, offline message, and a message while the server wakes (T3)
- [x] Sharing from the YouTube app on Android (F6)
- [x] Keyboard and screen-reader pass (T4)
- [x] Backup command, and a practice restore into a test database
- [x] Read YouTube's full policies: the privacy page and links are added. They do not allow playing in a tab nobody is viewing. The owner chose to keep that (P4), knowing the risk

**Done when** every rule in the spec has been tested or checked by hand, and the app has been used for a real session with several people.

## Phase 7: Colors

- [x] The old app's colors as shared names, light and dark, used by every screen (T5)
- [x] Main buttons black, or white on dark. Red marks what is active, playing or focused
- [x] Delete and clear are outlined on the page, and solid red only in the confirmation
- [x] The player page is always dark (T2)
- [x] App icon and browser colors

**Done when** no screen names a color directly, text is readable in both themes (contrast of at least 4.5 to 1), and nothing teal is left.

## Phase 8: Screens

Same layout and behavior, better looking.

- [x] "Now playing" card: larger picture, red edge, moving bars while playing
- [x] Star on "Now playing" and "Up next", the same on every device (L6)
- [x] Rooms as large tiles, each avatar with its own color
- [x] Playlists as covers made from their first four videos
- [x] Filled icon for the open tab, outlined for the others
- [x] Empty screens that say what to do next

**Done when** each screen has been checked on a phone and a wide screen, in both themes, with a keyboard, and with reduced motion.

## Phase 9: Quick search

- [x] "Karaoke" and "Lyrics" buttons in Find (F9)

**Done when** a tap uses one search, the same tap again within a day uses none, and a word that is already typed is not added twice.

## Phase 10: Names

- [x] Optional name on the PIN screen, remembered on the device, and changeable in the room (R7)
- [x] "Added by" on queue items (Q13)
- [x] Names in the privacy page

**Done when** two devices see each other's names on new items, leaving the name empty works everywhere, and queues saved before this phase still open.

## Phase 11: Taking turns

- [x] The rule in `packages/shared`, written with its tests (Q15)
- [x] The room's switch (Q14)

**Done when** a video added by a second device plays after the first device's next one, random command sequences still leave every device identical, and with the switch off nothing has changed.

## Phase 12: Easier on every screen

- [x] The playing video above the tabs on phones, with pause and next (T6)
- [x] The queue stays in view on wide screens (T7)
- [x] The room fills wide screens, with the library as tiles (T7)
- [x] A choice between list and grid in Find (L7)
- [x] Moving a video with taps, in the queue and in playlists (T4)
- [x] Shorter tops on phones, so that the queue and the search box come first
- [x] A wrong PIN is explained at its box, which is ready for the next try
- [x] A new enter screen: the room, a name, and one box per PIN digit (R2, R7)
- [x] Admin sign-in as a popup, and room cards on the admin page (A4)
- [x] An icon on every button, and an ✕ to close popups (T8)
- [x] The main button of every popup at the bottom right (T8)
- [x] The queue as two cards that fit any width, with the total time
- [x] The old app's volume control: a speaker that opens a slider beside it (Q9)
- [x] Find with its search box always at hand, fewer rows above the videos, and a scroll bar (T7, L8)
- [x] The player's own tab fills the window, with "Up next" in the space the video leaves (P11)

**Done when** nothing scrolls sideways or blocks a tap from 320 px phones to a TV, also on its side and while playing.

## Phase 13: Admin tabs

- [x] A shield icon instead of the word "Admin" (A4)
- [x] Rooms and Library as tabs, with the password and signing out above them (A5)
- [x] Any room's library: search, select, delete, copy to other rooms, clear (A5)
- [x] Only the admin deletes library videos (L4)

**Done when** a device in a room cannot delete library videos, also not by calling the server itself, and videos copied to another room appear there without a reload.

## Phase 14: Trusted devices

- [x] A Features tab, with a switch for asking for the admin password on this device (A6)
- [x] The shield opens the admin page directly where the switch is off (A4, A6)

**Done when** a device with the switch off opens the admin page in one tap, every other device is still asked, and changing the password makes all of them ask again.

## Phase 15: YouTube usage

- [x] A Usage tab: today's searches, each room's, the last 14 days, and other calls (A7)

**Done when** a new search raises the day's and the room's number, the same search again does not, and a refusal by YouTube is shown as one.

## Phase 16: A calmer room

- [x] Only + on every row, with the star, handle and ⋮ under the mouse, and in a menu for fingers (T10)
- [x] Sorting, layout, Select, "Queue all", "Take turns", clearing and leaving in menus (T9)
- [x] One queue panel, where only "Up next" scrolls (T7)
- [x] Red only for what plays, the open tab, the focus and deleting (T5)

**Done when** everything can still be done with a mouse, the keyboard and a finger, from 320 px phones to a wide screen.

## Phase 17: Videos that play only on YouTube

- [x] "Find another version" for links, the library, playlists and skipped videos (F10, P9)
- [x] A chosen version takes the blocked one's place in a playlist (Y4)
- [x] "Open on YouTube" on the playing device (F11)

**Done when** a blocked video never stops the queue, and looking for another version uses a search only after a tap.

## Phase 18: Backup and restore

- [x] A Backup tab that downloads all rooms as one file (A8)
- [x] Restoring such a file, or one from `npm run backup`, after a check, a comparison and a backup of how things are now (A8)
- [x] A restore that stops halfway changes nothing, or is finished at the next start

**Done when** a restored room opens with its old PIN, queue, library and playlists, every device was told why it was signed out, and a damaged file changes nothing.

## Phase 19: Recommended videos

- [x] Plays and early skips are counted for each video of a room (L9)
- [x] "Recommended" as the library's default order, beside Newest and A to Z (L2, L9)

**Done when** all videos are still shown, nothing moves while scrolling, and 20,000 videos still load quickly.

## Phase 20: Support

- [x] "Support" in the menu, with an InstaPay QR code that can be saved (T11)
- [x] The owner scanned it with a bank app and saw the right name
- [x] "Install app" in the menu, with the steps where a browser has no install window (T13)

**Done when** someone can pay from another phone, or from the same one with the saved picture.

## Phase 21: Smarter search

- [x] Punctuation is ignored, and "&" is the same as "and" (L10)
- [x] Close matches, with a note, when nothing has the typed words (L10)
- [x] Saved videos and older backups get the new search text by themselves

**Done when** "thats", "that's" and "that’s" find the same songs, and 20,000 videos are still searched in under half a second.

## Phase 22: A new look

- [x] Coral on warm black, a light theme, the Figtree font, and dark as the default (T2, T5)
- [x] A sidebar, three panels and one bar of controls on wide screens (T1, T7)
- [x] Home, with what was played, what is recommended, and channels (H1, H2)
- [x] Four tabs and a new small player on phones (T1, T6)

**Done when** everything that could be done before still can, from 320 px phones to a very wide screen, in both themes.

## Phase 23: More control over playing

- [x] Going to another place in the video, from any device (Q16)
- [x] Previous, which needs the queue to remember what was played (Q17)
- [x] Autoplay from the room's library when the queue ends, without YouTube searches (Q18)

**Done when** each works from a phone while the TV plays.

## Later, if wanted

- Guests who can add but not skip or clear
- Voting on what plays next
- Anything from the spec's "Left out on purpose" list

## Main risks

| Risk | What we do |
| --- | --- |
| Browsers block background playback | Tested in phase 0 |
| YouTube's rules on background playback | They do not allow it. Kept by the owner's choice. YouTube could block the API key, or the player on this site |
| Only 100 searches a day | Library first, links, cache, room limits. More can be requested |
| The free server sleeps | A clear message. A paid instance if it bothers people |
