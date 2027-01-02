import {
  addButton,
  AGENT,
  ELEPHANTS,
  enterRoom,
  expect,
  fillLibrary,
  nowPlaying,
  openPage,
  openRowMenu,
  SPRING,
  test,
  upNext,
} from "./fixtures.js";

test.beforeEach(async ({ page, room }) => {
  await enterRoom(page, room, { name: "Ana" });
  await openPage(page, "Find");
  await fillLibrary(page, [AGENT.id, SPRING.id, ELEPHANTS.id]);
});

test("Q1, Q2, Q13: videos queue up in order, with the name of who added them", async ({ page }) => {
  await expect(page.getByText("Nothing is playing")).toBeVisible();
  for (const { title } of [AGENT, SPRING, ELEPHANTS]) await addButton(page, title).click();

  await expect(nowPlaying(page)).toContainText(AGENT.title);
  await expect(nowPlaying(page)).toContainText("Added by Ana");
  await expect(upNext(page)).toContainText([SPRING.title, ELEPHANTS.title]);

  // The server has it too.
  await page.reload();
  await expect(nowPlaying(page)).toContainText(AGENT.title);
  await expect(upNext(page)).toContainText([SPRING.title, ELEPHANTS.title]);
});

test("Q4, Q5, Q6: reorder, play now, and next", async ({ page }) => {
  for (const { title } of [AGENT, SPRING, ELEPHANTS]) await addButton(page, title).click();

  const menu = await openRowMenu(page, ELEPHANTS.title);
  await menu.getByRole("button", { name: "Play next" }).click();
  await expect(upNext(page)).toContainText([ELEPHANTS.title, SPRING.title]);

  await page.getByRole("button", { name: `Play ${SPRING.title} now` }).click();
  await expect(nowPlaying(page)).toContainText(SPRING.title);
  await expect(upNext(page)).toContainText([AGENT.title, ELEPHANTS.title]);

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(nowPlaying(page)).toContainText(AGENT.title);
  await expect(upNext(page)).toContainText([ELEPHANTS.title]);
});

test("Q7: removing and clearing can be undone", async ({ page }) => {
  for (const { title } of [AGENT, SPRING]) await addButton(page, title).click();

  const menu = await openRowMenu(page, SPRING.title);
  await menu.getByRole("button", { name: "Remove" }).click();
  await expect(upNext(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(upNext(page)).toContainText([SPRING.title]);

  await page.getByRole("button", { name: "Queue options" }).click();
  await page.getByRole("button", { name: "Clear the queue" }).click();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByText("Nothing is playing")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(nowPlaying(page)).toContainText(AGENT.title);
  await expect(upNext(page)).toContainText([SPRING.title]);
});

test("Q19: a video that is queued already is added again only when asked", async ({
  page,
  room,
  newDevice,
}) => {
  await addButton(page, AGENT.title).click();
  await addButton(page, SPRING.title).click();
  await expect(upNext(page)).toHaveCount(1);

  // Also when someone else added it.
  const other = await newDevice();
  await enterRoom(other, room);
  await openPage(other, "Find");
  await expect(upNext(other)).toHaveCount(1);
  await addButton(other, AGENT.title).click();
  await expect(other.getByText(`Playing already: ${AGENT.title}`)).toBeVisible();
  await addButton(other, SPRING.title).click();
  await expect(other.getByText(`Already in the queue: ${SPRING.title}`)).toBeVisible();
  await expect(upNext(other)).toHaveCount(1);

  await other.getByRole("button", { name: "Add anyway" }).click();
  await expect(other.getByText(`Added ${SPRING.title}`)).toBeVisible();
  await expect(upNext(page)).toContainText([SPRING.title, SPRING.title]);

  // One that is not queued is added without a question.
  await addButton(other, ELEPHANTS.title).click();
  await expect(upNext(page)).toContainText([SPRING.title, SPRING.title, ELEPHANTS.title]);
});

test("Q9, Q12: two devices share one queue", async ({ page, room, newDevice }) => {
  const other = await newDevice();
  await enterRoom(other, room, { name: "Ben" });
  await openPage(other, "Find");
  await expect(page.getByRole("heading", { name: room.name })).toContainText("2 devices");

  await addButton(page, AGENT.title).click();
  await expect(nowPlaying(other)).toContainText(AGENT.title);

  // At the same moment: both stay, in the same order everywhere.
  await Promise.all([
    addButton(page, SPRING.title).click(),
    addButton(other, ELEPHANTS.title).click(),
  ]);
  for (const device of [page, other]) {
    await expect(upNext(device)).toHaveCount(2);
    await expect(upNext(device).filter({ hasText: SPRING.title })).toContainText("Added by Ana");
    await expect(upNext(device).filter({ hasText: ELEPHANTS.title })).toContainText("Added by Ben");
  }
  await expect(async () => {
    expect(await upNext(other).allInnerTexts()).toEqual(await upNext(page).allInnerTexts());
  }).toPass({ timeout: 5000 });

  await other.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByRole("region", { name: "Paused" })).toContainText(AGENT.title);
});

test("A device that was offline catches up", async ({ page, room, newDevice }) => {
  const other = await newDevice();
  await enterRoom(other, room);
  await openPage(other, "Find");
  await addButton(page, AGENT.title).click();
  await expect(nowPlaying(other)).toContainText(AGENT.title);

  await other.context().setOffline(true);
  await expect(other.getByText("Connecting…")).toBeVisible();
  await expect(addButton(other, SPRING.title)).toBeDisabled();
  await addButton(page, SPRING.title).click();
  await expect(upNext(page)).toContainText([SPRING.title]);
  await expect(upNext(other)).toHaveCount(0);

  await other.context().setOffline(false);
  await expect(upNext(other)).toContainText([SPRING.title], { timeout: 15_000 });
  await expect(addButton(other, ELEPHANTS.title)).toBeEnabled();
});
