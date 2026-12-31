# Data and API

A design to build from. If something changes while building, update this file in the same commit.

## Collections

| Collection | One per | Main fields |
| --- | --- | --- |
| `videos` | YouTube video | `_id` (video ID), `title`, `channelTitle`, `channelPictureUrl` (empty if there is none, missing until asked for), `thumbnailUrl`, `durationSec`, `playable`, `fetchedAt`. The details are empty once YouTube no longer has the video |
| `rooms` | room | `name`, `avatar`, `pinAuth`, `createdAt` |
| `room_queues` | room | `rev`, `applied` (ids of the last 200 commands), `items: [{ queueId, videoId, addedBy, device, auto }]` (the last three only if known), `history` (the last 50 that ended or were skipped), `isPaused`, `isRepeat`, `volume`, `isMuted`, `takeTurns`, `isAutoplay` |
| `room_players` | room | `playerId`, `expiresAt`, `progress: { queueId, position, playing }`, `progressAt`, `started` (the last queue item counted as played) |
| `library` | room and video | `_id` (`<room>:<video>`), `roomId`, `videoId`, `sortTitle`, `searchText`, `addedAt`, `isFavorite`, `lastPlayedAt`, `plays` and `skips` (missing until first counted) |
| `playlists` | playlist | `roomId`, `name`, `videoIds`, `updatedAt` |
| `sessions` | sign-in | hashed token, `kind` (room or admin), `roomId`, `secretId` (which PIN or password it was made with), `trusted` (an admin device that is not asked for the password), `expiresAt` |
| `attempts` | room, admin or address | `fails`, `lockedUntil`, `expiresAt` |
| `search_cache` | search and page | normalized words, `videoIds`, `next` (YouTube's name for the next page), `expiresAt` |
| `youtube_usage` | Pacific day | `searches` (raised to the limit when YouTube refuses), `searchesByRoom` (what was really made), `units` |
| `settings` | setting | the admin password hash |
| `updates` | change | `doneAt`: changes to the saved data that are made only once, such as switching autoplay on in older rooms (Q18) |

Favorites and recently played are fields of the library entry, not separate lists. That works because everything queued is also in the library (Q3).

`sortTitle` is made from the title, and `searchText` from the title and channel, both without capitals and accents. `searchText` also has no punctuation, and "and" for "&" (L10). At every start the server renews those an earlier version made, and a restore does so for an older backup. Numbers in `sortTitle` are padded, so "Part 2" comes before "Part 10". The refresh job updates both.

### Indexes

| Collection | Index | For |
| --- | --- | --- |
| `library` | `roomId + sortTitle + _id` | Title order |
| `library` | `roomId + addedAt + _id` | Newest first |
| `library` | `roomId + lastPlayedAt + _id` | Recently played |
| `library` | `videoId` | Refresh job |
| `playlists` | `roomId + updatedAt` | Listing |
| `videos` | `fetchedAt` | Refresh job |
| `sessions`, `attempts`, `search_cache` | `expiresAt`, expiring | Automatic cleanup |

Library search checks each word against `searchText` within one room. If nothing matches, it reads the texts of what is shown, looks for words close to the typed ones, and searches for those too (L10). Pages of a library say so with `isClose`. The rules are in `packages/shared/src/words.ts`, which the web app also uses for pasted playlists. With at most 20,000 entries this needs no search engine: tests require an answer in under half a second, also with a typing mistake. Only the first such search after a start may take a little longer.

### Recommended order

`services/recommend.ts` gives every video of a room a score (L9). The server reads the whole library for it, so it keeps the scores in memory: the last 20 orders, each named by the `order` a device sends. The same `order` gives the same places, also for a search or the favorites. A restart forgets them, and the next request makes new ones. Without `order` they are made for that one request.

### Refresh job

At start-up, and hourly while awake, the server refreshes videos not updated for 25 days, 50 per call. It does the same once for videos without `channelPictureUrl`, from an earlier version or an older backup. Videos YouTube no longer returns are marked not playable and lose their stored details. Videos that no library or queue uses, such as old search results, are deleted instead. On a sleeping free server the job waits for the next visit.

## Live messages

A socket needs a valid room cookie and joins only that room.

On connecting, or after `room:resync`, the server sends `room:snapshot`: the queue, its revision, the ids of the latest commands, the details of its videos and of its history's, the state of its player, and `device`: the code this device gets on the items it adds.

### Commands

Sent as `room:command`, each with its own `id`. A command whose id is among the room's latest is not carried out again, so sending one twice is safe. Each is answered with `{ ok: true, rev }` or `{ ok: false, code, message }`.

| Command | Data | Rules |
| --- | --- | --- |
| `queue.add` | `items: [{ queueId, videoId, addedBy }]` | Q2, Q3, Q11, Q13. With `takeTurns` on, Q15 decides the places. The server sets each item's `device` from the sign-in |
| `queue.setTurns` | `takeTurns` | Q14 |
| `queue.playNow` | `queueId` | Q5 |
| `queue.move` | `queueId`, `beforeId` or null for the end | Q4 |
| `queue.remove` | `queueId`, `ended` | Q6. With `ended` it goes to the history (Q17) |
| `queue.skip` | `queueId` | Q6. Ignored unless it is playing |
| `queue.clear` | | Q6 |
| `queue.shuffle` | `seed` | Q6. The seed gives everyone the same order |
| `queue.replace` | `queueIds`, `items`, `returning` | Y2 and its Undo, and Previous: `returning` is the item of the history that comes back, with a new id (Q17). Takes the listed items away and puts the new ones in front. What someone added meanwhile is not listed, so it stays |
| `queue.insert` | `items`, `afterId` or null for the front | Undo of remove and clear, and the other version of a skipped video (P9). If the item before was played meanwhile, they come next |
| `queue.reorder` | `queueIds` | Undo of shuffle. Unlisted items go last |
| `playback.set` | any of `isPaused`, `isRepeat`, `volume`, `isMuted`, `isAutoplay` | Q9, Q18 |

A command about an item that is gone succeeds and changes nothing. Play now, Next, Previous, and adding to an empty queue also end a pause.

The server accepts only video IDs it already has in `videos`; search and links put them there. `queue.add` also saves them to the library.

A change that could not be sent for 30 seconds is given up, with a message, rather than surprising the room later. What the playing device reports is always sent, because it already happened.

After a change that leaves at most the playing video, the server itself sends a `queue.add` with an `auto` item if autoplay is on (Q18). Changes are made as optional fields where possible: tabs that were open during a deploy still run the old code.

A video that ended, or could not be played, is reported by the player as `queue.remove`, with `ended` if it ended. It names the item, so it is also right when someone chose another video meanwhile.

| Player message | Data |
| --- | --- |
| `player:update` | `playerId`, `takeover`, `hidden`, `progress`. Asks for the lease or keeps it, every 20 seconds and whenever the progress changes unexpectedly. Answered with the player's state, or that another device has the lease |
| `player:seek` | `queueId`, `position`. From any device (Q16). Saved as the progress, and passed on to the room. Ignored unless that item is playing |
| `player:release` | `playerId` |
| `player:failed` | `playerId`, `videoId`. YouTube refuses to play it here. Marks it not playable until the next refresh; believed only from the playing device |

When the progress shows that a queue item started, its library entry gets a new `lastPlayedAt`. The first time for that queue item, `plays` goes up by one; going on after a pause does not count. A `queue.skip` in the first 30 seconds of a started item raises `skips`.

### Events

| Event | Data |
| --- | --- |
| `queue:applied` | `rev`, the command, details of new videos |
| `player:state` | the current `playerId` or null, when its lease ends, and the progress with its age |
| `player:seek` | `queueId`, `position`: the playing device goes there |
| `room:devices` | count. Tabs sharing a sign-in count as one |
| `room:updated` | the room's new name or avatar |
| `room:closed` | PIN changed, or room deleted |
| `data:changed` | `library`, `playlists`, or `played` when only the recently played ones changed: load it again |

## HTTP

All under `/api`. Lists come in pages with a `cursor`.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /health` | anyone | Health check, without the database |
| `GET /address` | anyone | The visitor's own address as the server sees it |
| `GET /rooms` | anyone | Rooms, without secrets |
| `POST /session`, `GET`, `DELETE` | anyone | Enter with a PIN, current room, leave |
| `POST /admin/setup` | setup code | First password |
| `POST /admin/session`, `GET`, `DELETE` | anyone | Admin sign-in, status, sign-out |
| `GET /admin/usage` | admin | YouTube searches and other calls: today, by room, and the last 14 days |
| `POST /admin/backup` | admin, with the password | The rooms and everything in them, as a file |
| `POST /admin/backup/check` | admin | Checks a backup file, and counts what is in it and what is there now |
| `POST /admin/restore` | admin, with the password in `x-admin-password` | Replaces everything by what is in the file |
| `PUT /admin/trust` | admin, with the password | Stop asking this device for the password. `DELETE` asks again |
| `PUT /admin/password` | admin | Change it |
| `POST /rooms`, `PATCH /rooms/:id`, `DELETE` | admin | Manage rooms |
| `GET /admin/rooms/:id/library?view=&sort=&q=&cursor=` | admin | Browse and search any room's library |
| `GET /admin/rooms/:id/library/ids?view=&sort=&q=` | admin | IDs of everything shown, for "All" |
| `POST /admin/rooms/:id/library/delete` | admin | Delete videos, also from playlists |
| `POST /admin/rooms/:id/library/copy` | admin | Copy videos to other rooms. Returns what happened in each |
| `DELETE /admin/rooms/:id/library` | admin | Clear the library, and empty the playlists |
| `GET /find/left` | room | Searches left today |
| `GET /find/search?q=&page=` | room | Search YouTube, through the cache. Also returns searches left |
| `GET /find/versions?id=&search=` | room | Up to five other uploads of a stored video, whether YouTube was searched for them, and searches left. Only `search=yes` may use a search |
| `POST /find/link` | room | What a link leads to: a video, or the id of a list |
| `GET /find/list?id=&page=` | room | A playlist's or channel's videos, 50 at a time |
| `GET /library?view=&sort=&order=&q=&cursor=` | room | Browse and search the library. `sort` is `added`, `title` or `recommended`, the last with an `order` |
| `GET /library/playable?view=&sort=&order=&q=` | room | Up to 1,000 videos of what is shown, for "Queue all" |
| `GET /library/ids?view=&sort=&q=` | room | IDs of everything shown, for "Select all" |
| `POST /library` | room | Save videos |
| `PATCH /library/:videoId` | room | Set favorite. Saves the video again if it was deleted (L6) |
| `GET /about` | anyone | The contact shown on the privacy page |
| `GET /playlists`, `GET /playlists/:id`, `POST`, `DELETE /:id` | room | Playlists |
| `PATCH /playlists/:id` | room | One change: `name`, `add` videos, `remove` one, `replace` one `with` another, or `move` one `before` another |
| `POST /player/release` | room | Release the lease while a page closes |

Errors look like `{ "error": { "code": "LOCKED", "message": "…", "retryAfterMs": 900000 } }`.

## Environment

| Name | Purpose |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DB` | Database |
| `YOUTUBE_API_KEY` | Server only |
| `APP_ORIGIN` | The site's address, for checking socket origins. Optional on Render, which provides its own address |
| `ADMIN_SETUP_CODE` | Needed once, to set the first admin password |
| `YOUTUBE_SEARCH_LIMIT` | Optional. Searches a day, default 100 |
| `ROOM_SEARCH_LIMIT` | Optional. Searches a day per room, default 40 |
| `PORT` | Set by Render |

Never give a secret the `VITE_` prefix: those values are built into the browser code.
