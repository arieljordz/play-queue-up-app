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

## Later, if wanted

- "Added by" names, and taking turns so one person cannot fill the queue
- Guests who can add but not skip or clear
- Voting on what plays next
- One-tap "karaoke" or "lyrics" added to a search
- Anything from the spec's "Left out on purpose" list

## Main risks

| Risk | What we do |
| --- | --- |
| Browsers block background playback | Tested in phase 0 |
| YouTube's rules on background playback | They do not allow it. Kept by the owner's choice. YouTube could block the API key, or the player on this site |
| Only 100 searches a day | Library first, links, cache, room limits. More can be requested |
| The free server sleeps | A clear message. A paid instance if it bothers people |
