# Architecture

## Overview

```
 Phones (remote)                 TV / laptop (player)
        |                               |
        |   live messages (Socket.IO)   |
        |   everything else (HTTP)      |
        +--------------+----------------+
                       |
            One Node service on Render
            web app + API + live messages
                 |              |
             MongoDB     YouTube Data API
```

## Monorepo

One repository, npm workspaces, one lockfile at the root.

```
play-queue-up-app/
  package.json          workspaces and the root scripts
  apps/
    web/                React app (Vite)
      src/app/          start-up, routes, layout
      src/features/     rooms, home, queue, player, find, playlists, admin
      src/live/         socket client, live store
      src/ui/           shared buttons, dialogs, lists
    server/             Express and Socket.IO
      src/http/         routes
      src/live/         socket handlers
      src/services/     rooms, queue, player, library, playlists
      src/youtube/      API client, link reader, search cache, usage
      src/db/           collections, indexes
  packages/
    shared/             message types, limits, queue rules
  docs/
```

- `web` and `server` may import `shared`. They never import each other.
- Routes and socket handlers check input and permissions, then call a service.

| Root script | Does |
| --- | --- |
| `npm run dev` | Runs web and server together |
| `npm run build` | Builds web, then server. Both include `shared` directly, so it has no build of its own |
| `npm start` | Runs the built server, which also serves the web app |
| `npm test`, `npm run lint`, `npm run typecheck` | Checks everything |
| `npm run test:e2e` | Builds the web app and tests it in a browser |
| `npm run backup` | Saves the database to a local file |
| `npm run restore` | Puts such a file into a new, empty database |

## Technology

| Area | Choice | Reason |
| --- | --- | --- |
| Language | TypeScript, strict | Web and server share message types, so mismatches fail at build time |
| Web | React, Vite | Well known, fast to develop |
| Live state | Zustand | Works outside React, which the socket needs |
| Server data | TanStack Query | Loading, caching and refreshing without hand-written timers |
| Styling | Tailwind CSS, Radix dialogs and menus | A fresh design, with accessible basics |
| Drag and drop | `@hello-pangea/dnd` | Good on touch and keyboard |
| YouTube player | A small wrapper of our own over the IFrame API | Background playback needs close control |
| Server | Express 5, Socket.IO | Simple; reconnecting and room broadcasts are built in |
| Validation | Zod, in `shared` | One definition for every message |
| Database | MongoDB, official driver | Fits the data; Atlas has a free plan |
| Tests | Vitest | Queue rules, player decisions, and the server with a real temporary database |
| Browser tests | Playwright | The main flows in the built app, also with two devices at once. Looks are checked by hand |

TypeScript stays on 6.0 until `typescript-eslint` supports 7, and React Router and the MongoDB driver on 7 because 8 needs a newer Node.

## Live queue

1. A tap becomes a small command, such as "play item X now". The browser applies it at once.
2. The server applies it with the same function, from `packages/shared`.
3. It saves only if the room's revision is unchanged since it was read. Otherwise it reads again and reapplies.
4. Every device receives the command and the new revision, applies it, then reapplies its own unanswered commands.
5. A device that finds a gap in revisions asks for a fresh copy.

Commands name items by `queueId`, never by position, so they stay correct when the list moves. Repeating one does no harm, so a retry cannot skip two videos.

## Player

- The playing device holds a lease (P1, P2). Progress is accepted only from it. The lease and progress are saved, so a server restart keeps them.
- One YouTube frame lives for the whole session. The next video is loaded inside the "ended" event, because browsers allow that in a background tab.
- Progress is sent only when it changes unexpectedly: start, pause, seek or stall. Devices count the seconds themselves.
- `engine.ts` decides when to load, start, restart and skip. It does not know the page or the server, so its tests use a simulated YouTube player. `session.ts` connects it to the lease, the queue and the browser.
- A pause counts as a person's only when the page is visible and YouTube's frame has the focus. Any other pause, such as a phone's, is undone when possible.
- A video whose owner turned off embedding cannot be played here by any setting (errors 101 and 150). Downloading or relaying it would break YouTube's terms, so the app offers another upload or YouTube itself (F10, F11).
- `playerHere.ts` remembers the player this browser started, so its other tabs know that they are on the playing device.
- After five videos in a row fail, the player stops instead of emptying the queue: the problem is then likely the device.

## Finding videos on YouTube

YouTube allows **100 searches a day** for the whole app, plus a separate 10,000 units for other calls. Reading up to 50 videos or channels, or a playlist page, costs 1 unit. New videos cost one more, for the profile pictures of their channels. So the plan is to need fewer searches, and to make each one count. ([source](https://developers.google.com/youtube/v3/determine_quota_cost), read 27 December 2026)

| Order | Way | Cost |
| --- | --- | --- |
| 1 | Filter the room's own library while typing | None |
| 2 | Paste a video link, or share it from the YouTube app | 2 units |
| 3 | Paste a playlist or channel link | About 3 units per 50 videos |
| 4 | Reuse a search someone made in the last 24 hours | None |
| 5 | Search YouTube | 1 of the 100 searches, plus 2 units |

Links are the biggest gain. YouTube's own app has better search, suggestions and history than any API, and sharing from it costs almost nothing.

How a YouTube search works:

- It runs only on Enter or the button, and only on the server, so the API key never reaches a browser.
- It asks for 50 results, the most possible, because the cost is per search, not per result. "More results" uses another search.
- Only embeddable videos are requested. A second call adds lengths.
- Searches are normalized (case, spaces) before checking the cache.
- "Find another version" (F10) compares titles without words such as "official video", and puts karaoke, live or cover versions after the same kind. `versions.ts` holds the rules. Its search is kept like any other, so asking again is free for 24 hours.
- Each room has its own daily share, 40 by default, so one room cannot use all 100.

A channel's videos without Shorts come from a list YouTube keeps for every channel, named `UULF` plus the channel's ID. It is not documented. If it ever stops working, "Include Shorts" still reads the documented list of all uploads.

Limits of links: YouTube's automatic mixes, Watch Later and private playlists cannot be read, and the app says so. Sharing into an installed web app works on Android but not on iPhone, where people copy and paste the link.

**Rejected: unofficial search libraries.** They have no daily limit, but they break YouTube's terms, stop working without notice, and are often blocked on hosting servers.

If 100 searches is still too few, Google accepts requests for more.

## YouTube's rules

- Titles, thumbnails and channel pictures may be stored for at most 30 days before a refresh. The server refreshes them in batches of 50, for 2 units each. ([policy](https://developers.google.com/youtube/terms/developer-policies))
- The player must be visible, at least 200 by 200 px, with nothing drawn over it. ([requirements](https://developers.google.com/youtube/terms/required-minimum-functionality))
- Pages must send `Referrer-Policy: strict-origin-when-cross-origin`. The Helmet package uses a stricter value by default, which makes the player fail with error 153.
- Apps may not offer playing in a tab or player nobody is viewing (policy III.I.9). This app does (P4): the owner chose on 27 December 2026 to keep it, knowing that YouTube could object.

## Security

- Sessions are `HttpOnly`, `Secure`, `SameSite=Lax` cookies backed by hashed tokens. The socket uses the same cookie and checks the origin.
- Wrong-PIN counters are updated atomically, so many guesses at once are all counted.
- Guesses at the same secret are checked one after another, so many at once cannot all be checked before the first is counted. This relies on running a single server.
- A sign-in belongs to the PIN or password it was made with. Changing that ends it at once.
- The visitor's address comes from the `CF-Connecting-IP` header on Render, which is not documented there, so it is checked after the first deploy. The limit of five tries per room works without it.
- PINs and the password are hashed with asynchronous `scrypt`.
- No endpoint returns the whole database.
- `.env` files are never committed. Only `.env.example` is, without values.

## Testing

| Level | Covers |
| --- | --- |
| Shared rules | Every Q rule, plus random command sequences that must leave everyone identical |
| Server | PIN limits, permissions, lease, library, link reading, with a test MongoDB and a fake YouTube |
| End to end | Playwright, in `e2e`: signing in, the queue, finding videos and the player with a fake YouTube. Two browsers: adding together, taking over, going offline and back |
| By hand | A real iPhone, Android phone and TV browser |
