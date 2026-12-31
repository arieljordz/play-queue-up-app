import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.js";

/** Lets the time pass until the app has stopped asking. */
async function untilStopped(page: Page) {
  await expect(async () => {
    await page.clock.runFor(8000);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 100 });
  }).toPass();
}

test("Says that the server is waking up, then continues by itself", async ({ page, room }) => {
  await page.clock.install();
  let wake = () => {};
  const awake = new Promise<void>((done) => (wake = done));
  await page.route("**/api/rooms", async (route) => {
    await awake;
    await route.continue();
  });
  await page.goto("/");
  await expect(page.getByText("Loading rooms…")).toBeVisible();
  await page.clock.runFor(4500);
  const message = page.getByText("The server is waking up.");
  await expect(message).toBeVisible();
  wake();
  await expect(page.getByRole("link", { name: room.name })).toBeVisible();
  await expect(message).toBeHidden();
});

test("Stops asking after a while, and has one button to try again", async ({ page, room }) => {
  await page.clock.install();
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("Cannot reach the server. Trying again…")).toBeVisible();
  await untilStopped(page);
  await expect(page.getByText("Trying again…")).toBeHidden();

  await page.unroute("**/api/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: room.name })).toBeVisible();
  await expect(page.getByText(/reach the server/)).toBeHidden();
});

test("Offers to try again while the rooms are still on the screen", async ({ page, room }) => {
  await page.clock.install();
  await page.goto("/");
  await expect(page.getByRole("link", { name: room.name })).toBeVisible();
  await page.route("**/api/**", (route) => route.abort());
  await untilStopped(page);
  await expect(page.getByText("Could not reach the server.")).toBeVisible();
  await expect(page.getByRole("link", { name: room.name })).toBeVisible();

  await page.unroute("**/api/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Could not reach the server.")).toBeHidden();
});
