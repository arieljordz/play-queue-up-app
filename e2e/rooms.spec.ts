import { ADMIN_PASSWORD, enterRoom, expect, PIN, SETUP_CODE, test } from "./fixtures.js";

test("A1, A2: the first admin sets a password, creates a room and deletes it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Create one as admin" }).click();

  const setup = page.getByRole("dialog", { name: "Set the admin password" });
  await setup.getByLabel("Setup code").fill(SETUP_CODE);
  await setup.getByLabel("New password").fill(ADMIN_PASSWORD);
  await setup.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.getByRole("button", { name: "New room" }).click();
  const form = page.getByRole("dialog", { name: "New room" });
  await form.getByLabel("Name").fill("Kitchen");
  await form.getByLabel("PIN").fill(PIN);
  await form.getByRole("button", { name: "Create room" }).click();
  await expect(page.getByText("Kitchen was created.")).toBeVisible();

  await page.getByRole("button", { name: "Delete Kitchen" }).click();
  await page.getByRole("button", { name: "Delete room" }).click();
  await expect(page.getByText("Kitchen was deleted.")).toBeVisible();
  await expect(page.getByText("There are no rooms yet")).toBeVisible();
});

test("A3, A4: a wrong admin password is refused, and leaving the page signs out", async ({
  page,
  room,
}) => {
  await page.goto("/admin");
  const signIn = page.getByRole("dialog", { name: "Admin sign-in" });
  await signIn.getByLabel("Admin password").fill("not the password");
  await signIn.getByRole("button", { name: "Sign in" }).click();
  await expect(signIn.getByRole("alert")).toHaveText("Wrong password. 4 tries left.");

  await signIn.getByLabel("Admin password").fill(ADMIN_PASSWORD);
  await signIn.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: `Edit ${room.name}` })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/admin");
  await expect(signIn).toBeVisible();
});

test("R1, R2, R4: the right PIN enters the room, and a reload stays in it", async ({
  page,
  room,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: room.name }).click();
  const pin = page.getByLabel("PIN", { exact: true });
  await pin.fill("9999");
  await expect(page.getByRole("alert")).toHaveText("Wrong PIN. 4 tries left.");
  await expect(pin).toHaveValue("");

  await pin.fill(PIN);
  await expect(page).toHaveURL(/\/room/);
  await page.reload();
  await expect(page.getByRole("heading", { name: room.name })).toContainText("1 device");
});

test("R3: five wrong PINs lock the room, even for the right one", async ({ page, room }) => {
  await page.goto(`/enter/${room.id}`);
  const pin = page.getByLabel("PIN", { exact: true });
  for (const left of ["4 tries left", "3 tries left", "2 tries left", "1 try left"]) {
    await pin.fill("9999");
    await expect(page.getByRole("alert")).toContainText(left);
  }
  await pin.fill("9999");
  await expect(page.getByRole("alert")).toContainText("Too many wrong tries");

  const answer = page.waitForResponse("**/api/session");
  await pin.fill(PIN);
  expect((await answer).ok()).toBe(false);
  await expect(page.getByRole("alert")).toContainText("Too many wrong tries");
});

test("R6: changing the PIN signs devices out, and says why", async ({ page, room, admin }) => {
  await enterRoom(page, room);
  const changed = await admin.patch(`/api/rooms/${room.id}`, { data: { pin: "5678" } });
  expect(changed.ok()).toBe(true);
  await expect(page.getByText("The room's PIN was changed.")).toBeVisible();
  await enterRoom(page, room, { pin: "5678" });
});

test("Leaving the room signs this device out", async ({ page, room }) => {
  await enterRoom(page, room);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Leave the room" }).click();
  await expect(page.getByRole("heading", { name: "Choose a room" })).toBeVisible();
  await page.goto("/room");
  await expect(page.getByRole("heading", { name: "Choose a room" })).toBeVisible();
});

test("R1: the room this device is in comes first, and opens without the PIN", async ({
  page,
  room,
  admin,
}) => {
  const created = await admin.post("/api/rooms", {
    data: { name: "Kitchen", avatar: "star", pin: PIN },
  });
  expect(created.ok()).toBe(true);
  await enterRoom(page, room);
  await page.goto("/");
  const others = page.getByRole("region", { name: "Other rooms" });
  await expect(others.getByRole("link")).toHaveText([/Kitchen/]);
  await page.getByRole("link", { name: "Go back to your room" }).click();
  await expect(page.getByRole("heading", { name: room.name })).toContainText("1 device");
});
