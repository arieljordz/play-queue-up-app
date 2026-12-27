# Trials

Things that can only be tried on the live site, or on real devices. They are done in a normal room.

| Where | Trial 1: live connection | Trial 2: background playback |
| --- | --- | --- |
| This computer, desktop app's browser, 27 Dec 2026 | Passed | Passed |
| Render, two devices | To do | |
| Desktop Chrome or Edge, from Render | | To do |
| TV browser, from Render | | To do |
| iPhone, other app open | | To do |
| iPhone, screen locked | | To do |
| Android phone, other app open | | To do |
| Android phone, screen locked | | To do |

## How to run them

**Trial 1:** enter the same room on two devices. Add, move and pause on one, and watch the other. Then use **Manual Deploy > Restart service** on Render, and try again without reloading.

**Trial 2:** add at least three short videos and press **Play here**. Switch to another tab or app, or lock the screen, until the third one plays. Songs behave differently from short clips, for example because of ads, so also try some.

## What counts as passed

- **Trial 1:** each change appears on the other device within a second or so, before and after the restart, without a reload.
- **Trial 2, computer or TV:** all videos play to the end with the tab in the background.
- **Trial 2, phones:** nothing has to pass. Phones usually pause web video in the background, so this only records what people should expect. If they do, the player belongs on a TV or computer, and phones are remotes.

## Results

### This computer

Trial 1: a second tab received the messages. After the server was stopped and started, the open tab reconnected by itself in 3 seconds.

Trial 2: ten videos played to the end with the tab in the background.
