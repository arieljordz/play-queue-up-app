import {
  addButton,
  AGENT,
  enterRoom,
  expect,
  fillLibrary,
  nowPlaying,
  SPRING,
  test,
  upNext,
} from "./fixtures.js";

test("T1, T6: the tabs switch pages, and Find shows what is playing", async ({ page, room }) => {
  await enterRoom(page, room);
  await fillLibrary(page, [AGENT.id, SPRING.id]);
  const tabs = page.getByRole("navigation", { name: "Room" });
  await tabs.getByRole("link", { name: "Queue" }).tap();
  await expect(page.getByText("Nothing is playing")).toBeVisible();

  await tabs.getByRole("link", { name: "Find" }).tap();
  await expect(page.getByText("Nothing is playing")).toBeHidden();
  await addButton(page, AGENT.title).tap();
  await addButton(page, SPRING.title).tap();
  await expect(nowPlaying(page)).toContainText(AGENT.title);
  await addButton(page, SPRING.title).tap();
  await expect(page.getByText(`Already in the queue: ${SPRING.title}`)).toBeInViewport();
  await expect(page.getByRole("button", { name: "Add anyway" })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath("duplicate.png") });
  await page.getByRole("button", { name: "Close", exact: true }).tap();
  await nowPlaying(page).getByRole("button", { name: "Next" }).tap();
  await expect(nowPlaying(page)).toContainText(SPRING.title);

  await tabs.getByRole("link", { name: "Queue" }).tap();
  await expect(nowPlaying(page)).toContainText(SPRING.title);
  await expect(upNext(page)).toHaveCount(0);
});
