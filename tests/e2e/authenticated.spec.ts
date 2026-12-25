import { expect, test } from "@playwright/test";

const appUrl =
  process.env.E2E_BASE_URL ??
  `http://127.0.0.1:${process.env.E2E_PORT ?? "3000"}`;

test("Feed proxy returns normalized Events without exposing raw Feed URLs", async ({
  request,
}) => {
  const response = await request.get(
    "/api/feeds/events?windowStart=2026-06-21T00:00:00.000Z&windowEnd=2026-06-28T00:00:00.000Z",
  );
  const payload = await response.json();

  expect(response.ok()).toBe(true);
  expect(payload.events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        title: "School drop-off",
        allDay: false,
        assignment: { kind: "person", personId: "you" },
        startsAt: "2026-06-21T08:10:00.000Z",
        endsAt: "2026-06-21T08:40:00.000Z",
      }),
      expect.objectContaining({
        title: "Family day",
        allDay: true,
        assignment: { kind: "shared" },
        startsAt: "2026-06-21T00:00:00.000Z",
        endsAt: "2026-06-22T00:00:00.000Z",
      }),
    ]),
  );
  expect(JSON.stringify(payload)).not.toContain("/api/e2e/ical");
});

test("authenticated Viewer sees the shared household dashboard shell", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Family Planner" })).toBeVisible();
  await expect(page.getByText("Today")).toBeVisible();
  await expect(page.getByText("You")).toBeVisible();
  await expect(page.getByText("Wife")).toBeVisible();
  await expect(page.getByText("Daughter")).toBeVisible();
  await expect(page.getByText("School drop-off")).toBeVisible();
});

test("authenticated Viewer can open protected calendar source settings", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");
  await page.getByRole("link", { name: "Settings" }).click();

  await expect(page).toHaveURL(/\/settings/);
  await expect(
    page.getByRole("heading", { name: "Calendar Sources" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "iCal Feeds" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Google Calendar" })).toBeVisible();
});

test("authenticated Viewer can choose and persist a dark theme", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const darkTheme = page.getByRole("button", { name: "Dark" });
  await darkTheme.click();

  await expect(darkTheme).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(() => page.evaluate(() => window.localStorage.getItem("family-planner-theme")))
    .toBe("dark");

  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Dark" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("authenticated Viewer can follow the system colour preference", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const systemTheme = page.getByRole("button", { name: "System" });
  await systemTheme.click();

  await expect(systemTheme).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.documentElement).colorScheme),
    )
    .toContain("dark");
});

test("authenticated Viewer sees timed Events in the correct Person columns", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const youColumn = page.getByRole("region", { name: "You Day Grid column" });
  const wifeColumn = page.getByRole("region", { name: "Wife Day Grid column" });
  const daughterColumn = page.getByRole("region", {
    name: "Daughter Day Grid column",
  });

  await expect(youColumn.getByText("School drop-off")).toBeVisible();
  await expect(wifeColumn.getByText("Dentist appointment")).toBeVisible();
  await expect(
    daughterColumn.getByText("Piano lesson with an intentionally long title"),
  ).toBeVisible();

  await expect(wifeColumn.getByText("School drop-off")).toHaveCount(0);
  await expect(youColumn.getByText("Dentist appointment")).toHaveCount(0);
});

test("authenticated Viewer sees the now line at a deterministic current time", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
    {
      name: "e2e_dashboard_now",
      value: "2026-06-21T10:45:00.000",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  await expect(
    page.getByRole("separator", { name: "Current time 10:45" }),
  ).toBeVisible();
});

test("authenticated Viewer sees timed Events and now line positioned by clock time", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
    {
      name: "e2e_dashboard_now",
      value: "2026-06-21T10:45:00.000",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const grid = page.getByRole("region", {
    name: "You timed Events from 7 AM to 8 PM",
  });
  const schoolDropOff = page.getByRole("article", {
    name: /School drop-off 8:10-8:40/,
  });
  const nowLine = page.getByRole("separator", { name: "Current time 10:45" });

  const [gridBox, eventBox, nowBox] = await Promise.all([
    grid.boundingBox(),
    schoolDropOff.boundingBox(),
    nowLine.boundingBox(),
  ]);

  expect(gridBox).not.toBeNull();
  expect(eventBox).not.toBeNull();
  expect(nowBox).not.toBeNull();

  const displayHeight = gridBox!.height;
  const schoolTopRatio = (eventBox!.y - gridBox!.y) / displayHeight;
  const nowTopRatio = (nowBox!.y - gridBox!.y) / displayHeight;

  expect(schoolTopRatio).toBeGreaterThan(0.08);
  expect(schoolTopRatio).toBeLessThan(0.11);
  expect(nowTopRatio).toBeGreaterThan(0.28);
  expect(nowTopRatio).toBeLessThan(0.3);
});

test("authenticated Viewer can read short and overlapping timed Events", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const shortEvent = page.getByRole("article", {
    name: /Vitamins 7:05-7:10/,
  });
  const schoolDropOff = page.getByRole("article", {
    name: /School drop-off 8:10-8:40/,
  });
  const readingPrep = page.getByRole("article", {
    name: /Reading group prep 8:25-9:05/,
  });

  const [shortBox, schoolBox, readingBox] = await Promise.all([
    shortEvent.boundingBox(),
    schoolDropOff.boundingBox(),
    readingPrep.boundingBox(),
  ]);

  expect(shortBox).not.toBeNull();
  expect(schoolBox).not.toBeNull();
  expect(readingBox).not.toBeNull();

  expect(shortBox!.height).toBeGreaterThanOrEqual(44);
  expect(schoolBox!.y).toBeLessThan(readingBox!.y + readingBox!.height);
  expect(readingBox!.y).toBeLessThan(schoolBox!.y + schoolBox!.height);
  expect(Math.abs(schoolBox!.x - readingBox!.x)).toBeGreaterThan(80);
  expect(schoolBox!.width).toBeGreaterThan(120);
  expect(readingBox!.width).toBeGreaterThan(120);
});

test("authenticated Viewer sees non-overlapping timed Events separated visually", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const vitamins = page.getByRole("article", {
    name: /Vitamins 7:05-7:10/,
  });
  const schoolDropOff = page.getByRole("article", {
    name: /School drop-off 8:10-8:40/,
  });

  const [vitaminsBox, schoolBox] = await Promise.all([
    vitamins.boundingBox(),
    schoolDropOff.boundingBox(),
  ]);

  expect(vitaminsBox).not.toBeNull();
  expect(schoolBox).not.toBeNull();
  expect(vitaminsBox!.y + vitaminsBox!.height).toBeLessThanOrEqual(schoolBox!.y);
});

test("authenticated Viewer sees overlapping timed Events side-by-side without covering each other", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const schoolDropOff = page.getByRole("article", {
    name: /School drop-off 8:10-8:40/,
  });
  const readingPrep = page.getByRole("article", {
    name: /Reading group prep 8:25-9:05/,
  });

  const [schoolBox, readingBox] = await Promise.all([
    schoolDropOff.boundingBox(),
    readingPrep.boundingBox(),
  ]);

  expect(schoolBox).not.toBeNull();
  expect(readingBox).not.toBeNull();

  const horizontalOverlap =
    Math.min(schoolBox!.x + schoolBox!.width, readingBox!.x + readingBox!.width) -
    Math.max(schoolBox!.x, readingBox!.x);

  expect(horizontalOverlap).toBeLessThanOrEqual(4);
});

test("authenticated Viewer sees Event content fit inside each Event card", async ({
  page,
}) => {
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const eventCards = [
    {
      card: page.getByRole("article", { name: /Vitamins 7:05-7:10/ }),
      title: "Vitamins",
    },
    {
      card: page.getByRole("article", { name: /School drop-off 8:10-8:40/ }),
      title: "School drop-off",
    },
    {
      card: page.getByRole("article", { name: /Reading group prep 8:25-9:05/ }),
      title: "Reading group prep",
    },
    {
      card: page.getByRole("article", {
        name: /Dentist appointment 10:30-11:15/,
      }),
      title: "Dentist appointment",
    },
    {
      card: page.getByRole("article", {
        name: /Piano lesson with an intentionally long title 16:00-17:00/,
      }),
      title: "Piano lesson with an intentionally long title",
    },
  ];

  for (const { card, title } of eventCards) {
    const [cardBox, timeBox, titleBox, titleLineHeight, isClippingContent] =
      await Promise.all([
      card.boundingBox(),
      card.locator(".event-time").boundingBox(),
      card.getByText(title).boundingBox(),
      card
        .getByText(title)
        .evaluate((element) => Number.parseFloat(getComputedStyle(element).lineHeight)),
      card.evaluate(
        (element) =>
          element.scrollHeight > element.clientHeight ||
          element.scrollWidth > element.clientWidth,
      ),
    ]);

    expect(cardBox, `${title} card should render`).not.toBeNull();
    expect(timeBox, `${title} time should render`).not.toBeNull();
    expect(titleBox, `${title} title should render`).not.toBeNull();
    expect(timeBox!.y, `${title} time should fit within card top`).toBeGreaterThanOrEqual(
      cardBox!.y,
    );
    expect(
      titleBox!.y + titleBox!.height,
      `${title} title should fit within card bottom`,
    ).toBeLessThanOrEqual(cardBox!.y + cardBox!.height);
    expect(
      titleBox!.height,
      `${title} title should not be vertically clipped`,
    ).toBeGreaterThanOrEqual(titleLineHeight * 0.8);
    expect(isClippingContent, `${title} card should not clip content`).toBe(false);
  }
});

test("authenticated Viewer gets a stable landscape iPad Day Grid layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.context().addCookies([
    {
      name: "e2e_viewer_auth",
      value: "authenticated",
      url: appUrl,
    },
  ]);

  await page.goto("/");

  const youColumn = page.getByRole("region", { name: "You Day Grid column" });
  const wifeColumn = page.getByRole("region", { name: "Wife Day Grid column" });
  const daughterColumn = page.getByRole("region", {
    name: "Daughter Day Grid column",
  });
  const longTitleEvent = page.getByRole("article", {
    name: /Piano lesson with an intentionally long title 16:00-17:00/,
  });

  const [youBox, wifeBox, daughterBox, longTitleBox] = await Promise.all([
    youColumn.boundingBox(),
    wifeColumn.boundingBox(),
    daughterColumn.boundingBox(),
    longTitleEvent.boundingBox(),
  ]);
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );

  expect(hasHorizontalOverflow).toBe(false);
  expect(youBox).not.toBeNull();
  expect(wifeBox).not.toBeNull();
  expect(daughterBox).not.toBeNull();
  expect(longTitleBox).not.toBeNull();
  expect(youBox!.x).toBeLessThan(wifeBox!.x);
  expect(wifeBox!.x).toBeLessThan(daughterBox!.x);
  expect(longTitleBox!.width).toBeGreaterThan(180);
  expect(longTitleBox!.height).toBeGreaterThanOrEqual(44);
});
