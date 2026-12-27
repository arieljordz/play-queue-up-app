# Play Queue Up

Shared rooms where people line up YouTube videos from their phones and play them on one screen.

**Status: phase 5.** Rooms, PINs, the admin page, the shared queue, the player, YouTube search and links, the library and playlists work locally. The player has not been tried on phones or a TV. The [trials](docs/trials.md) on Render and on phones are still open. See the [roadmap](ROADMAP.md).

This is a new app. It takes its idea from `yt-queue-app`, but shares no code, data or accounts with it.

## Documents

| Read | For |
| --- | --- |
| [docs/01-product-spec.md](docs/01-product-spec.md) | What the app does, and what was left out on purpose |
| [docs/02-architecture.md](docs/02-architecture.md) | How it is built, and how YouTube search works |
| [docs/03-data-and-api.md](docs/03-data-and-api.md) | Database, live messages, HTTP endpoints |
| [docs/04-deploy-to-render.md](docs/04-deploy-to-render.md) | Deploying by hand, step by step |
| [ROADMAP.md](ROADMAP.md) | The build order |

## Run it

Needs Node 22.12 or newer, below 25, and MongoDB on this computer or an address in `.env`. Copy `.env.example` to `.env` and choose an `ADMIN_SETUP_CODE`. Searching and links need a `YOUTUBE_API_KEY`.

```
npm install
npm run dev
```

Open http://localhost:5173. `npm test`, `npm run lint`, `npm run typecheck` and `npm run build` are the same checks GitHub runs on every push. The tests use their own temporary MongoDB, downloaded on the first run.

If a tool reports `Cannot find native binding` after a package was added, delete `node_modules` and `package-lock.json` and run `npm install` again. It is a [bug in npm](https://github.com/npm/cli/issues/4828).

## In short

- **Monorepo** with npm workspaces: `apps/web`, `apps/server`, `packages/shared`.
- TypeScript, React, Express, Socket.IO, MongoDB.
- The server owns each room's queue, and every device sees changes at once.
- One Render web service serves everything.
