import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.js";

const openMenu = (page: Page) => page.getByRole("button", { name: "Menu", exact: true }).click();
const installButton = (page: Page) => page.getByRole("button", { name: "Install app" });

test("T13: Install opens the browser's own window, and is gone once installed", async ({
  page,
}) => {
  await page.goto("/");
  await openMenu(page);
  await expect(installButton(page)).toBeVisible();
  // The test browser never offers it by itself.
  await page.evaluate(() => {
    const offer = new Event("beforeinstallprompt", { cancelable: true });
    const prompt = () => {
      document.title = offer.defaultPrevented ? "Asked" : "Asked twice";
      return Promise.resolve();
    };
    window.dispatchEvent(Object.assign(offer, { prompt }));
  });
  await installButton(page).click();
  await expect(page).toHaveTitle("Asked");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await openMenu(page);
  await expect(page.getByRole("button", { name: "Support" })).toBeVisible();
  await expect(installButton(page)).toBeHidden();
});

test.describe("on an iPhone", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });

  test("T13: Install shows the steps", async ({ page }) => {
    await page.goto("/");
    await openMenu(page);
    await installButton(page).click();
    const popup = page.getByRole("dialog", { name: "Install app" });
    await expect(popup).toContainText("Add to Home Screen");
    await popup.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeFocused();
  });
});
