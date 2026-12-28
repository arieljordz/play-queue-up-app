# Deploy to Render by hand

There is no `render.yaml`. Everything is set in Render's dashboard, once. The monorepo deploys as **one web service**.

Button and field names may differ slightly from what Render shows.

## 1. Before you start

- The repository is on GitHub.
- **MongoDB Atlas:** create a cluster and a database user. Under Network Access, allow Render's outbound addresses, which are listed in the service's Connect menu after step 2.
- **YouTube:** in Google Cloud Console, enable YouTube Data API v3 and create a key restricted to that API. Do not restrict it to a website, because the server uses it.

## 2. Create the service

In Render: **New > Web Service**, then choose the repository.

This one service is the whole app: it also serves the pages. Do not create a Static Site for the frontend. If the form asks for a Publish Directory, it is the wrong one; the right one asks for a Start Command.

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

**Local development and the live site share one database.** Rooms, PINs and the admin password are the same in both, and deleting a room locally deletes it on the live site. The automated tests are separate: they use a temporary database.

Without `YOUTUBE_API_KEY`, everything but searching and links works. The service does not start without `MONGODB_URI`.

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | The same as in the local `.env` |
| `MONGODB_DB` | `play-queue-up-db` |
| `YOUTUBE_API_KEY` | The key from step 1 |
| `ADMIN_SETUP_CODE` | Leave out when the database already has an admin password. Otherwise a long random text |
| `CONTACT` | Optional: an email or web address for questions, shown publicly on the About and privacy page. YouTube asks for one |
| `APP_ORIGIN` | Only with your own domain: its address, such as `https://queue.example.com`. Otherwise leave it out, and the service uses its `onrender.com` address |

Do not set `PORT`; Render does.

## 4. First deploy

1. Deploy, and wait for the health check to pass.
2. Open the site's admin page and sign in. With a new database, enter the setup code and choose the admin password first.
3. Remove `ADMIN_SETUP_CODE` from Render, if you set it.
4. Create a room and enter it on two devices. Both should show "2 devices".
5. Check that visitors cannot fake their address. Run this with your site's address:

   ```
   curl.exe -H "CF-Connecting-IP: 1.2.3.4" https://your-name.onrender.com/api/address
   ```

   It should be refused or show your real address. If it shows `1.2.3.4`, the limit of 25 tries per address can be avoided. The limit of five per room still works.
6. Follow the [trials](trials.md).

## Later deploys

Push to `main`, then choose **Manual Deploy > Deploy latest commit**. Connected devices reconnect by themselves, and the playing video continues.

If a version is bad, open the service's deploy history and roll back to the previous one.

## Free plan

- The service sleeps after 15 minutes without traffic and takes about a minute to wake. It stays awake while devices are connected.
- It may restart at any time. The app keeps nothing important only in memory.
- Details: [Render's free plan](https://render.com/docs/free).

## Backups

The **Backup** tab of the admin page downloads a backup, and restores one (A8). Use it on the live site, not on a local copy with the same database: only the server that restores can tell its devices. A restore needs room in the database for the old and the new data at the same time.

The commands below also save the admin password, and work when the site does not. The Backup tab takes their files too, but keeps the current admin password. Run this on your own computer, with the database address in your local `.env`:

```
npm run backup
```

It saves a file in `backups`, which git ignores. Keep it private: it contains the hashed PINs and admin password.

To bring one back, give the file and a name for a **new** database:

```
npm run restore -- backups/the-file.jsonl.gz play-queue-up-restored
```

It refuses a database that has anything in it, so it never overwrites the live one. Then set `MONGODB_DB` to the new name, locally and on Render. Everyone enters their PIN again. A file from the Backup tab has no admin password: set it again with the setup code.

## If something fails

| Problem | Likely cause |
| --- | --- |
| `Publish directory … does not exist`, or every page says `Not Found` | It was created as a Static Site. Delete it and create a Web Service |
| Build cannot find `vite` or `tsc` | `--include=dev` is missing |
| Build cannot find `@pqu/shared` | Root Directory is not empty |
| Starts, but everything reports a database error | Atlas network access, or `MONGODB_URI` |
| Pages open, but the queue never connects | The site has its own domain and `APP_ORIGIN` is missing or different |
| Videos show error 153 | The `Referrer-Policy` header is wrong |
