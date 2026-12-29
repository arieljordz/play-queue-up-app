import {
  addButton,
  AGENT,
  ELEPHANTS,
  enterRoom,
  expect,
  fillLibrary,
  nowPlaying,
  SPRING,
  test,
  upNext,
} from "./fixtures.js";

const BOX = "Search, or paste a YouTube link";

test.beforeEach(({ page, room }) => enterRoom(page, room));

test("F1, L2: typing filters the library without asking YouTube", async ({ page, app }) => {
  await fillLibrary(page, [AGENT.id, SPRING.id, ELEPHANTS.id]);
  await expect(addButton(page, AGENT.title)).toBeVisible();

  await page.getByLabel(BOX).fill("movie spring");
  await expect(addButton(page, AGENT.title)).toBeHidden();
  await expect(addButton(page, SPRING.title)).toBeVisible();

  await page.getByLabel(BOX).fill("qqqq zzzz");
  await expect(page.getByText("Nothing here for “qqqq zzzz”")).toBeVisible();
  expect(app.youtube.count("search")).toBe(0);
});

test("F2, Q3: Enter searches YouTube, and what is queued joins the library", async ({
  page,
  app,
}) => {
  const [first, second] = app.youtube.addVideos(2) as [string, string];
  app.youtube.searches.set("night drive", [first, second]);

  await page.getByLabel(BOX).fill("night drive");
  await page.getByLabel(BOX).press("Enter");
  await expect(page.getByRole("heading", { name: "“night drive” on YouTube" })).toBeVisible();
  await addButton(page, `Title ${second}`).click();
  await expect(nowPlaying(page)).toContainText(`Title ${second}`);

  await page.getByRole("button", { name: "Clear the search" }).click();
  await expect(addButton(page, `Title ${second}`)).toBeVisible();
  await expect(addButton(page, `Title ${first}`)).toBeHidden();
  expect(app.youtube.count("search")).toBe(1);
});

test("F3: a pasted link shows its video, without using a search", async ({ page, app }) => {
  app.youtube.videos.set("abcdefghijk", { title: "From a link" });
  await page.getByLabel(BOX).fill("https://youtu.be/abcdefghijk");
  await addButton(page, "From a link").click();
  await expect(nowPlaying(page)).toContainText("From a link");
  expect(app.youtube.count("search")).toBe(0);
});

test("L1: a favorite appears under Favorites", async ({ page }) => {
  await fillLibrary(page, [AGENT.id, SPRING.id]);
  const star = page.getByRole("button", { name: `${SPRING.title}: favorite` });
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(addButton(page, AGENT.title)).toBeHidden();
  await expect(addButton(page, SPRING.title)).toBeVisible();
});

test("L4: selected videos become a playlist, which plays", async ({ page }) => {
  await fillLibrary(page, [AGENT.id, SPRING.id, ELEPHANTS.id]);
  await expect(addButton(page, AGENT.title)).toBeVisible();
  await page.getByRole("button", { name: "Sort, layout and more" }).click();
  await page.getByRole("button", { name: "Select videos" }).click();
  await page.getByRole("checkbox", { name: AGENT.title }).check();
  await page.getByRole("checkbox", { name: SPRING.title }).check();
  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Add to playlist" }).click();

  const dialog = page.getByRole("dialog", { name: "Add to playlist" });
  await dialog.getByLabel("Name").fill("Party");
  await dialog.getByRole("button", { name: "Create and add" }).click();
  await expect(page.getByText("Added 2 videos to the playlist.")).toBeVisible();

  const tabs = page.getByRole("navigation", { name: "Room" });
  await tabs.getByRole("link", { name: "Playlists" }).click();
  await page.getByRole("link", { name: "Party" }).click();
  await expect(page.getByRole("heading", { name: "Party" })).toBeVisible();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(nowPlaying(page)).toBeVisible();
  await expect(upNext(page)).toHaveCount(1);
});
