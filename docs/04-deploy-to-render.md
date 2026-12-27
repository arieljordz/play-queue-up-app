# Deploy to Render by hand

There is no `render.yaml`. Everything is set in Render's dashboard, once. The monorepo deploys as **one web service**.

Button and field names may differ slightly from what Render shows.

## 1. Before you start

- The repository is on GitHub.
- **MongoDB Atlas:** create a cluster and a database user. Under Network Access, allow Render's outbound addresses, which are listed in the service's Connect menu after step 2.
- **YouTube:** in Google Cloud Console, enable YouTube Data API v3 and create a key restricted to that API. Do not restrict it to a website, because the server uses it.

## 2. Create the service

In Render: **New > Web Service**, then choose the repository.

| Field | Value |
| --- | --- |
| Language | Node |
| Branch | `main` |
| Root Directory | *leave empty* |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Auto-Deploy | Off, to deploy only when you choose |

- **Root Directory stays empty** because the workspaces need the root `package.json` and lockfile.
- **`--include=dev` matters**: with `NODE_ENV=production`, npm skips the build tools and the build fails.
- The Node version comes from `engines` in the root `package.json`.

## 3. Environment variables

**For phase 0, only `NODE_ENV` is needed.** MongoDB, YouTube and the setup code come with later phases.

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | From Atlas |
| `MONGODB_DB` | `play-queue-up` |
| `YOUTUBE_API_KEY` | The key from step 1 |
| `ADMIN_SETUP_CODE` | A long random text |
| `APP_ORIGIN` | Only with your own domain: its address, such as `https://queue.example.com`. Otherwise leave it out, and the service uses its `onrender.com` address |

Do not set `PORT`; Render does.

## 4. First deploy

In phase 0, deploy and then follow the [trials](trials.md). The steps below apply from phase 1.

1. Deploy, and wait for the health check to pass.
2. Open the site's admin page, enter the setup code, and choose the admin password.
3. Remove `ADMIN_SETUP_CODE` from Render.
4. Create a room, enter it on two devices, and play a video.

## Later deploys

Push to `main`, then choose **Manual Deploy > Deploy latest commit**. Connected devices reconnect by themselves, and the playing video continues.

If a version is bad, open the service's deploy history and roll back to the previous one.

## Free plan

- The service sleeps after 15 minutes without traffic and takes about a minute to wake. It stays awake while devices are connected.
- It may restart at any time. The app keeps nothing important only in memory.
- Details: [Render's free plan](https://render.com/docs/free).

## Backups

Run `npm run backup` on your own computer, with the database address in your local `.env`. Keep the file private: it contains the hashed PINs.

## If something fails

| Problem | Likely cause |
| --- | --- |
| Build cannot find `vite` or `tsc` | `--include=dev` is missing |
| Build cannot find `@pqu/shared` | Root Directory is not empty |
| Starts, but everything reports a database error | Atlas network access, or `MONGODB_URI` |
| Pages open, but the queue never connects | The site has its own domain and `APP_ORIGIN` is missing or different |
| Videos show error 153 | The `Referrer-Policy` header is wrong |
