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

test.beforeEach(async ({ page, room }) => {
  await enterRoom(page, room);
  await fillLibrary(page, [AGENT.id, SPRING.id, ELEPHANTS.id]);
});

test("H1, H2: Home recommends videos, and playing one keeps the interrupted one", async ({
  page,
}) => {
  const forYou = page.getByRole("region", { name: "Recommended for this room" });
  await forYou.getByRole("button", { name: `Play ${AGENT.title} now` }).click();
  await expect(nowPlaying(page)).toContainText(AGENT.title);
  await expect(upNext(page)).toHaveCount(0);

  await addButton(page, ELEPHANTS.title).click();
  await expect(upNext(page)).toContainText([ELEPHANTS.title]);
  await forYou.getByRole("button", { name: `Play ${SPRING.title} now` }).click();
  await expect(nowPlaying(page)).toContainText(SPRING.title);
  await expect(upNext(page)).toContainText([AGENT.title, ELEPHANTS.title]);
});

test("H1: a channel opens its videos in Find", async ({ page, app }) => {
  await page
    .getByRole("button", { name: `Videos of ${AGENT.channelTitle}` })
    .first()
    .click();
  await expect(page).toHaveURL(/\/room\/find$/);
  await expect(page.getByLabel("Search, or paste a YouTube link")).toHaveValue(AGENT.channelTitle);
  await expect(addButton(page, AGENT.title)).toBeVisible();
  expect(app.youtube.count("search")).toBe(0);
});

test("H1: a channel shows its profile picture, or a video if that does not load", async ({
  page,
  app,
}) => {
  const good = "https://yt3.ggpht.com/good=s240";
  const bad = "https://yt3.ggpht.com/bad=s240";
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';
  await page.route(good, (route) => route.fulfill({ body: svg, contentType: "image/svg+xml" }));
  const setPicture = (channelTitle: string, channelPictureUrl: string) =>
    app.db.videos.updateMany({ channelTitle }, { $set: { channelPictureUrl } });
  await setPicture(AGENT.channelTitle, good);
  await setPicture(ELEPHANTS.channelTitle, bad);
  await page.reload();

  const picture = (name: string) =>
    page.getByRole("button", { name: `Videos of ${name}`, exact: true }).locator("img");
  await expect(picture(AGENT.channelTitle)).toHaveAttribute("src", good);
  await expect(picture(AGENT.channelTitle)).toHaveJSProperty("naturalWidth", 9);
  await expect(picture(ELEPHANTS.channelTitle)).toHaveAttribute("src", ELEPHANTS.thumbnailUrl);
});

test("T7: typing from Home opens Find, and Ctrl K goes to the search box", async ({ page }) => {
  await page.keyboard.press("Control+k");
  await page.keyboard.type("spring");
  await expect(page).toHaveURL(/\/room\/find$/);
  await expect(page.getByLabel("Search, or paste a YouTube link")).toHaveValue("spring");
  await expect(addButton(page, SPRING.title)).toBeVisible();
  await expect(addButton(page, AGENT.title)).toBeHidden();
});

test("T7: the queue can be hidden, but not around the player", async ({ page }) => {
  const queue = page.getByRole("region", { name: "Up next" });
  await page.getByRole("button", { name: "Show the queue" }).click();
  await expect(queue).toBeHidden();
  await page.getByRole("button", { name: "Show the queue" }).click();
  await expect(queue).toBeVisible();

  await page.getByRole("button", { name: "Play here" }).click();
  await expect(page.getByRole("button", { name: "Stop playing here" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Show the queue" })).toBeHidden();
});

test("T2: the app is dark until someone chooses otherwise", async ({ page }) => {
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Light" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await openPage(page, "Playlists");
});
