# Phase 0 trials

Two parts of the design could fail for reasons outside our code. They are tried before anything is built on them.

| Where | Trial 1: live connection | Trial 2: background playback |
| --- | --- | --- |
| This computer, desktop app's browser, 27 Dec 2026 | Passed | Passed, with one change in the background |
| Render, two devices | To do | |
| Desktop Chrome or Edge, from Render | | To do |
| iPhone, other app open | | To do |
| iPhone, screen locked | | To do |
| Android phone, other app open | | To do |
| Android phone, screen locked | | To do |

## How to run them

Deploy first, with the [Render guide](04-deploy-to-render.md).

**Trial 1:** open `/trial/live` on two devices and follow the steps on the page. To restart, use **Manual Deploy > Restart service** on Render.

**Trial 2:** open `/trial/player` and follow the steps on the page. Real songs behave differently from short clips, for example because of ads, so also try some: `/trial/player?v=ID,ID,ID`, where each ID is the 11 characters after `v=` in a YouTube address.

Press **Copy** at the end, and paste each log below.

## What counts as passed

- **Trial 1:** pings arrive both ways, before and after the restart, without a reload. The log says `by websocket`.
- **Trial 2, desktop:** all videos finish with the tab in the background.
- **Trial 2, phones:** nothing has to pass. Phones usually pause web video in the background, so this only records what people should expect. If they do, the player belongs on a TV or computer, and phones are remotes.

## Results

### This computer

Trial 1: a second tab received the ping. After the server was stopped and started, the open tab reconnected by itself in 3 seconds.

Trial 2: videos 1 and 2 changed while visible, 2 and 3 while hidden:

```
15:41:12  [hidden]  Tab went to the background
15:41:16  [hidden]  Video 2: ended
15:41:16  [hidden]  Video 3: unstarted
15:41:17  [hidden]  Video 3: playing
15:41:36  [hidden]  Video 3: ended
```

This was a short test: the tab was hidden for half a minute, and browsers slow down tabs that stay hidden for longer.
