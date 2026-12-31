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
    fakePlayer: { end(): void; getCurrentTime(): number; fail(code: number): void };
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

const playerTime = (page: Page) => page.evaluate(() => window.fakePlayer.getCurrentTime());
/** In the bar of controls: Home has one too, and may still be closing. */
const position = (page: Page) =>
  nowPlaying(page).getByRole("slider", { name: "Position in the video" });

test("Q16: another device moves the video, by mouse and by keyboard", async ({
  page,
  room,
  newDevice,
}) => {
  const other = await newDevice();
  await enterRoom(other, room);
  await openPage(other, "Find");
  const bar = (await position(other).boundingBox())!;
  await other.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2);
  const middle = AGENT.durationSec / 2;
  await expect.poll(() => playerTime(page)).toBeGreaterThan(middle - 5);
  expect(await playerTime(page)).toBeLessThan(middle + 10);
  await expect
    .poll(async () => Number(await position(page).inputValue()))
    .toBeGreaterThan(middle - 5);

  await position(other).press("Home");
  await expect.poll(() => playerTime(page)).toBeLessThan(5);
  await position(other).press("ArrowRight");
  await position(other).press("ArrowRight");
  await expect.poll(() => playerTime(page)).toBeGreaterThan(9);
  await expectPlaying(page, AGENT);
});

test("Q17: previous starts again, or goes back", async ({ page }) => {
  const back = page.getByRole("button", { name: "Previous", exact: true });
  await page.evaluate(() => window.fakePlayer.end());
  await expectPlaying(page, SPRING);
  await back.click();
  await expectPlaying(page, AGENT);
  await expect(upNext(page)).toContainText([SPRING.title, ELEPHANTS.title]);

  await position(page).press("End");
  await position(page).press("ArrowLeft");
  await expect.poll(() => playerTime(page)).toBeGreaterThan(20);
  await back.click();
  await expect.poll(() => playerTime(page)).toBeLessThan(5);
  await expectPlaying(page, AGENT);
});

test("Q18: autoplay goes on when nothing is left", async ({ page }) => {
  await page.getByRole("button", { name: "Queue options" }).click();
  await page.getByRole("switch", { name: "Autoplay" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expectPlaying(page, ELEPHANTS);
  await expect(upNext(page)).toHaveCount(1);
  await expect(upNext(page)).toContainText(["Autoplay"]);
  // The one that was played longest ago.
  await page.evaluate(() => window.fakePlayer.end());
  await expectPlaying(page, AGENT);
});
