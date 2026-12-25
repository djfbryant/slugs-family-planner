import { expect, test } from "@playwright/test";

test("signed-out Viewer cannot see household schedule content", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole("heading", { name: "Family Planner" })).toBeVisible();
  await expect(page.getByText("No household Events yet")).toHaveCount(0);
});

test("signed-out Viewer cannot view or change calendar source settings", async ({
  page,
  request,
}) => {
  await page.goto("/settings");

  await expect(page).toHaveURL(/\/sign-in/);

  const response = await request.post("/api/calendar/sources", {
    data: {
      name: "Private calendar",
      secretUrl: "https://calendar.example/private.ics",
      assignmentKind: "shared",
      color: "#0f766e",
    },
  });

  expect(response.status()).toBe(401);
});
