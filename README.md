# Play Queue Up

Shared rooms where people line up YouTube videos from their phones and play them on one screen.

**Status: phase 0.** The empty app and its two trial pages work locally. See the [roadmap](ROADMAP.md) and the [trial results](docs/trials.md).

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

Needs Node 22.12 or newer, below 25.

```
npm install
npm run dev
```

Open http://localhost:5173. `npm test`, `npm run lint`, `npm run typecheck` and `npm run build` are the same checks GitHub runs on every push.

## In short

- **Monorepo** with npm workspaces: `apps/web`, `apps/server`, `packages/shared`.
- TypeScript, React, Express, Socket.IO, MongoDB.
- The server owns each room's queue, and every device sees changes at once.
- One Render web service serves everything.
