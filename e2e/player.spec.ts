import type { Page } from "@playwright/test";
import {
  addButton,
  AGENT,
  ELEPHANTS,
  enterRoom,
  expect,
  fillLibrary,
  nowPlaying,
  openPage,
  SPRING,
  test,
  upNext,
} from "./fixtures.js";

declare global {
  interface Window {
    /** From fakePlayer.js. */
    fakePlayer: { end(): void; fail(code: number): void };
  }
}

/** Waits until the fake YouTube player plays this video. */
async function expectPlaying(page: Page, video: { id: string }) {
  const player = page.getByTestId("youtube");
  await expect(player).toHaveAttribute("data-video", video.id);
  await expect(player).toHaveAttribute("data-state", "playing");
}

test.beforeEach(async ({ page, room }) => {
  await enterRoom(page, room);
  await openPage(page, "Find");
  await fillLibrary(page, [AGENT.id, SPRING.id, ELEPHANTS.id]);
  for (const { title } of [AGENT, SPRING, ELEPHANTS]) await addButton(page, title).click();
  await expect(upNext(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Play here" }).click();
  await expectPlaying(page, AGENT);
});

test("P4: the next video starts when one ends", async ({ page }) => {
  await page.evaluate(() => window.fakePlayer.end());
  await expectPlaying(page, SPRING);
  await expect(nowPlaying(page)).toContainText(SPRING.title);
  await expect(upNext(page)).toContainText([ELEPHANTS.title]);
});

test("Q9: pausing the room pauses the player", async ({ page }) => {
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByTestId("youtube")).toHaveAttribute("data-state", "paused");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expectPlaying(page, AGENT);
});

test("P9: a video YouTube refuses is skipped, with a message", async ({ page }) => {
  await page.evaluate(() => window.fakePlayer.fail(150));
  await expectPlaying(page, SPRING);
  await expect(page.getByText(`Skipped ${AGENT.title}. It cannot be played here.`)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Find another version", exact: true }),
  ).toBeVisible();
});

test("P1: another device takes over, and the first one stops", async ({
  page,
  room,
  newDevice,
}) => {
  const other = await newDevice();
  await enterRoom(other, room);
  await expect(other.getByText("Another device or tab is playing.")).toBeVisible();
  await other.getByRole("button", { name: "Play here" }).click();

  await expectPlaying(other, AGENT);
  await expect(page.getByText("Another device took over.")).toBeVisible();
  await expect(page.getByTestId("youtube")).toHaveCount(0);
});
