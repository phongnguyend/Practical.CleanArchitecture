import { test, expect } from "@playwright/test";
import { PermissionKeys } from "../../src/permissionKeys";

for (const route of ["home", "products", "files", "users", "roles", "configurationgroups", "auditlogs", "admin/playgrounds/notification/web-push", "notifications"]) {
  test(`${route} leaves a consistent gap below the header`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/${route}`);
    if (route === "admin/playgrounds/notification/web-push") {
      await expect(page.getByText("No queued messages yet.", { exact: true })).toBeVisible();
    }
    const card = page.locator("main .card").first();
    await expect(card).toBeVisible();
    const header = await page.locator(".mobile-chrome").boundingBox();
    const bounds = await card.boundingBox();
    expect(bounds!.y - header!.y - header!.height).toBeCloseTo(16, 0);
    if (route !== "home") {
      const heading = card.locator(".screen-heading").first();
      await expect(heading).toBeVisible();
      const toolbar = await heading.boundingBox();
      expect(toolbar!.x).toBeCloseTo(16, 0);
      expect(toolbar!.y).toBeCloseTo(bounds!.y, 0);
      expect(toolbar!.width).toBeCloseTo(360 - 32, 0);
    }
  });
}

test("Back on the product form protects unsaved edits", async ({ page }) => {
  await page.goto("/products/add");
  const name = page.locator("#name");
  await name.fill("Draft product");
  await expect(name).toHaveValue("Draft product");
  const back = page.getByRole("button", { name: "Back", exact: true });
  await back.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Discard unsaved changes?");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(name).toHaveValue("Draft product");
  await back.click();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page).toHaveURL(/\/products$/);
});

for (const width of [320, 360, 412]) {
  test(`action buttons fit a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/products");
    await expect(page.locator(".action-group").first()).toBeVisible();
    const create = page.getByRole("link", { name: "Add new", exact: true });
    await expect(create).toBeVisible();
    const before = await create.boundingBox();
    const footer = await page.locator(".workspace-footer").boundingBox();
    expect(before!.height).toBeGreaterThanOrEqual(48);
    expect(width - before!.x - before!.width).toBeCloseTo(16, 0);
    expect(footer!.y - before!.y - before!.height).toBeCloseTo(16, 0);
    const buttons = await page.locator(".action-group > .btn").evaluateAll((items) =>
      items.map((item) => {
        const bounds = item.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right, height: bounds.height };
      }),
    );
    for (const button of buttons) {
      expect(button.left).toBeGreaterThanOrEqual(0);
      expect(button.right).toBeLessThanOrEqual(width);
      expect(button.height).toBeGreaterThanOrEqual(48);
    }
    await page.locator("main").evaluate(element => {
      element.scrollTop = element.scrollHeight;
    });
    expect(await page.locator("main").evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    expect(await create.boundingBox()).toEqual(before);
    const next = await page.getByRole("button", { name: "Next", exact: true }).boundingBox();
    expect(next!.y + next!.height).toBeLessThan(before!.y);
    await create.click();
    const save = page.getByRole("button", { name: "Save", exact: true });
    await save.scrollIntoViewIfNeeded();
    const cancelBounds = await page.getByRole("button", { name: "Cancel", exact: true }).boundingBox();
    const saveBounds = await save.boundingBox();
    expect(cancelBounds).not.toBeNull();
    expect(saveBounds).not.toBeNull();
    const horizontalGap = Math.abs(saveBounds!.x - cancelBounds!.x) - cancelBounds!.width;
    const verticalGap = Math.abs(saveBounds!.y - cancelBounds!.y) - cancelBounds!.height;
    expect(Math.max(horizontalGap, verticalGap)).toBeGreaterThanOrEqual(11);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "oidc.user:https://localhost:44367:ClassifiedAds.React",
      JSON.stringify({
        access_token: "local-ui-fixture",
        token_type: "Bearer",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        profile: { sub: "ui-fixture", preferred_username: "Test user" },
      }),
    );
  });
  await page.route("https://localhost:44312/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/me/permissions")) {
      const keys = Object.values(PermissionKeys);
      await route.fulfill({ json: keys.map(key => ({ key })) });
      return;
    }
    if (url.pathname.endsWith("/notifications/playgrounds/webpush") || url.pathname.endsWith("/notifications/playgrounds/inapp")) {
      await route.fulfill({ json: { provider: "Fake", deviceCount: 0, items: [] } });
      return;
    }
    if (url.pathname.endsWith("/notifications/inbox")) {
      await route.fulfill({ json: { items: [], total: 0 } });
      return;
    }
    if (url.pathname.endsWith("/notifications/status")) {
      await route.fulfill({ json: { enabled: false, allowTestMessages: false } });
      return;
    }
    if (/\/configurationgroups\/?$/i.test(url.pathname)) {
      await route.fulfill({
        json: [{ id: "00000000-0000-0000-0000-000000000001", name: "Default" }],
      });
      return;
    }
    const body = url.pathname.toLowerCase().includes("/products")
      ? Array.from({ length: 12 }, (_, i) => ({
          id: String(i),
          name: `Product ${i}`,
          code: `P${i}`,
          description: "Example",
          starRating: 3,
        }))
      : url.pathname.includes("/paged")
        ? { items: [], totalItems: 0 }
        : [];
    if (url.pathname.includes("/hubs/")) {
      await route.fulfill({
        status: 503,
        body: "Unavailable in isolated UI tests",
      });
      return;
    }
    await route.fulfill({ json: body });
  });
});
test("a restricted account cannot open users from the menu or a direct URL", async ({ page }) => {
  await page.route("**/api/me/permissions", route => route.fulfill({ json: [{ key: PermissionKeys.GetProducts }] }));
  await page.goto("/users");
  await expect(page.getByText("You do not have permission to view this section.")).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByText("Products", { exact: true })).toBeVisible();
  await expect(page.getByText("Users", { exact: true })).toHaveCount(0);
});

test("concurrent 401 responses show one session prompt and allow cancellation", async ({ page }) => {
  await page.route(/\/api\/(products|notifications\/unread-count)\b/i, route => route.fulfill({ status: 401 }));
  const products = page.waitForResponse(/\/api\/products\b/i);
  const unread = page.waitForResponse(/\/notifications\/unread-count/);
  await page.goto("/products");
  await Promise.all([products, unread]);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Session expired");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/products$/);
});

test("401 from notification polling opens sign-in directly on confirmation", async ({ page }) => {
  await page.route(/\/notifications\/unread-count/, route => route.fulfill({ status: 401 }));
  const issuer = "https://localhost:44367";
  await page.route(issuer + "/**", route => route.fulfill({
    json: { issuer, authorization_endpoint: issuer + "/connect/authorize" },
  }));
  await page.goto("/home");
  await page.getByRole("dialog").getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/^https:\/\/localhost:44367\/connect\/authorize\?/);
});

test("403 reports a request failure without prompting for sign-in", async ({ page }) => {
  await page.route(/\/api\/products\b/i, route => route.fulfill({ status: 403 }));
  await page.goto("/products");
  await expect(page.getByText("Request failed. Please try again.").first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("notification polling skips busy ticks and cancels stale requests on inbox changes", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const fetch = window.fetch;
    let requests = 0;
    window.fetch = async (url, options) => {
      if (!String(url).endsWith("/notifications/unread-count")) {
        return fetch(url, options);
      }
      const unreadCount = ++requests;
      if (unreadCount === 2) {
        options?.signal?.addEventListener("abort", () => {
          document.body.dataset.aborted = "true";
        });
        // Simulate a transport that still returns the stale response after cancellation.
        await new Promise<void>(resolve => {
          window.addEventListener("release-count", () => resolve(), { once: true });
        });
      }
      return Response.json({ unreadCount });
    };
  });
  await page.goto("/home");
  const bell = page.getByRole("link", { name: "Notifications", exact: true });
  await expect(bell).toHaveAttribute("title", "1 unread notifications");
  await page.clock.fastForward(28_000);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.clock.fastForward(2_000);
  await expect(bell).toHaveAttribute("title", "1 unread notifications");
  await page.evaluate(() => window.dispatchEvent(new Event("notifications-changed")));
  await expect(page.locator("body")).toHaveAttribute("data-aborted", "true");
  await expect(bell).toHaveAttribute("title", "3 unread notifications");
  await page.evaluate(() => window.dispatchEvent(new Event("release-count")));
  await page.clock.fastForward(100);
  await expect(bell).toHaveAttribute("title", "3 unread notifications");
  await page.clock.fastForward(30_000);
  await expect(bell).toHaveAttribute("title", "4 unread notifications");
});

test("inbox read state updates the footer unread badge", async ({ page }) => {
  let readAt: string | null = null;
  await page.route("**/api/notifications/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/read")) {
      readAt = "2026-12-08T01:00:00Z";
      await route.fulfill({ status: 204 });
    } else if (path.endsWith("/unread-count")) {
      await route.fulfill({ json: { unreadCount: readAt ? 0 : 1 } });
    } else if (path.endsWith("/inbox")) {
      const items = [
        { id: "inbox-record", title: "Shared inbox message", body: "Independent of delivery records", createdAt: "2026-12-08T00:00:00Z", readAt },
        { id: "second", title: "Same day", body: "Second message", createdAt: "2026-12-08T00:00:00Z", readAt: "2026-12-08T01:00:00Z" },
        { id: "older", title: "Earlier day", body: "Old message", createdAt: "2026-12-07T00:00:00Z", readAt: "2026-12-08T01:00:00Z" },
      ];
      await route.fulfill({ json: { items, total: items.length, unreadCount: readAt ? 0 : 1 } });
    } else {
      await route.fulfill({ json: { enabled: false, allowTestMessages: false } });
    }
  });
  await page.goto("/home");
  const bell = page.getByRole("link", { name: "Notifications", exact: true });
  await expect(bell.getByLabel("1 unread notifications", { exact: true })).toBeVisible();
  await bell.click();
  await expect(page.getByRole("heading", { name: "Shared inbox message" })).toBeVisible();
  await expect(page.getByText(/^(Connected|Connecting|Reconnecting|Disconnected)$/)).toHaveCount(0);
  const message = page.getByRole("article").filter({ hasText: "Shared inbox message" });
  const markRead = message.getByRole("button", { name: "Mark as read", exact: true });
  await expect(message.getByText(/\d.* \/ Unread$/)).toBeVisible();
  await expect(message.locator(".badge")).toHaveCount(0);
  const other = page.getByRole("article").filter({ hasText: "Same day" });
  await expect(other.getByRole("button", { name: "Mark as read" })).toHaveCount(0);
  for (const theme of ["light", "dark"]) {
    await page.evaluate(mode => document.documentElement.setAttribute("data-bs-theme", mode), theme);
    const readColor = await other.evaluate(node => getComputedStyle(node).backgroundColor);
    await expect(message).not.toHaveCSS("background-color", readColor);
    const border = await other.evaluate(node => getComputedStyle(node).borderColor);
    await expect(message).toHaveCSS("border-color", border);
  }
  await markRead.click();
  await expect(message.getByText(/\d.* \/ Read$/)).toBeVisible();
  await expect(markRead).toHaveCount(0);
  await expect(message).toHaveCSS("background-color", await other.evaluate(node => getComputedStyle(node).backgroundColor));
  await expect(page.locator("main .message-date")).toHaveCount(2);
  await expect(page.locator("main .message-date, main article")).toHaveText([
    /2026/, /Shared inbox message/, /Same day/, /2026/, /Earlier day/,
  ]);
  await expect(bell.locator(".badge")).toHaveCount(0);
});

test("home, theme, sign-out cancellation and mobile width", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to Classified Ads" }),
  ).toBeVisible();
  const signOut = page.getByRole("button", { name: "Sign out", exact: true });
  await expect(signOut).toHaveCount(0);
  await page.getByRole("button", { name: "Open menu" }).click();
  await signOut.click();
  const confirmation = page.getByRole("dialog", { name: "Confirm action" });
  await expect(confirmation.getByRole("button", { name: "Confirm", exact: true })).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("drawer opens on the left and dismisses without changing the page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/home");
  const toggle = page.getByRole("button", { name: "Open menu" });
  await expect(page.getByRole("link", { name: "Products" })).toHaveCount(0);
  await toggle.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  expect((await menu.boundingBox())?.x).toBe(0);
  await expect(menu.getByRole("link")).toHaveCount(8);
  await expect(menu.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  const signOut = menu.getByRole("button", { name: "Sign out" });
  await expect(signOut).toBeInViewport();
  const before = await signOut.boundingBox();
  await menu.getByRole("link", { name: "Admin" }).scrollIntoViewIfNeeded();
  await expect(signOut).toBeInViewport();
  expect(await signOut.boundingBox()).toEqual(before);
  await menu.getByRole("button", { name: "Close menu" }).click();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(page).toHaveURL(/\/home$/);
});

for (const [route, label] of [
  ["products", "Products"],
  ["files", "Files"],
  ["users", "Users"],
  ["roles", "Roles"],
  ["configurationgroups", "Configuration Groups"],
  ["auditlogs", "Audit logs"],
]) {
  test(`navigate to ${label}`, async ({ page }) => {
    await page.goto("/home");
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: label, exact: true })
      .click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/${route}$`));
    await expect(page.locator("main")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
test("footer opens Admin and stays selected in playgrounds", async ({ page }) => {
  await page.goto("/home");
  const footer = page.getByRole("navigation", { name: "Quick navigation" });
  const admin = footer.getByRole("link", { name: "Admin" });
  await admin.click();
  await page.getByRole("link", { name: "Playgrounds", exact: true }).click();
  await expect(admin).toHaveAttribute("aria-current", "page");
  await footer.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

for (const width of [320, 360, 412]) {
  test(`notification footer bell opens the inbox at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const unreadCount = width === 320 ? 150 : width === 360 ? 31 : 7;
    await page.route("**/api/notifications/unread-count", route =>
      route.fulfill({ json: { unreadCount } }),
    );
    await page.goto("/home");
    const header = page.getByRole("banner");
    const footer = page.getByRole("navigation", { name: "Quick navigation" });
    await expect(header.getByRole("link", { name: "Notifications" })).toHaveCount(0);
    await expect(header.getByRole("button", { name: "Open menu" })).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    const bell = footer.getByRole("link", { name: "Notifications", exact: true });
    const theme = header.getByRole("button", { name: /Theme/ });
    await expect(bell).toBeVisible();
    const badge = bell.getByLabel(`${unreadCount} unread notifications`, { exact: true });
    await expect(badge).toHaveText(unreadCount > 99 ? "99+" : String(unreadCount));
    await expect(page.getByRole("link", { name: "Notifications", exact: true })).toHaveCount(1);

    await expect(page.locator("main").getByRole("link", { name: "Notifications", exact: true })).toHaveCount(0);
    const bellBounds = await bell.boundingBox();
    const themeBounds = await theme.boundingBox();
    expect(bellBounds).not.toBeNull();
    expect(themeBounds).not.toBeNull();
    expect(bellBounds!.width).toBeGreaterThanOrEqual(44);
    expect(bellBounds!.height).toBeGreaterThanOrEqual(44);
    expect(bellBounds!.x + bellBounds!.width).toBeLessThanOrEqual(themeBounds!.x);
    expect(bellBounds!.y + bellBounds!.height).toBe(800);
    const badgeBounds = await badge.boundingBox();
    expect(badgeBounds).not.toBeNull();
    expect(badgeBounds!.height).toBe(22);
    if (unreadCount <= 99) {
      expect(badgeBounds!.width).toBe(badgeBounds!.height);
    }
    const iconBounds = await bell.locator("svg").boundingBox();
    expect(iconBounds).not.toBeNull();
    expect(badgeBounds!.x + badgeBounds!.width / 2).toBeGreaterThan(iconBounds!.x + iconBounds!.width);
    if (unreadCount <= 99) {
      expect(badgeBounds!.x).toBeGreaterThan(iconBounds!.x + iconBounds!.width);
    }
    await expect(badge).toHaveCSS("background-color", "rgb(185, 28, 28)");
    await expect(badge).toHaveCSS("color", "rgb(255, 255, 255)");
    expect(badgeBounds!.width, "Badge should stay compact even with different system fonts")
      .toBeLessThanOrEqual(bellBounds!.width * 2 / 3);
    expect(badgeBounds!.x).toBeGreaterThanOrEqual(bellBounds!.x);
    expect(badgeBounds!.x + badgeBounds!.width).toBeLessThanOrEqual(bellBounds!.x + bellBounds!.width);
    expect(badgeBounds!.y).toBeGreaterThanOrEqual(bellBounds!.y);
    expect(badgeBounds!.y + badgeBounds!.height).toBeLessThanOrEqual(bellBounds!.y + bellBounds!.height);
    expect(bellBounds!.x + bellBounds!.width - badgeBounds!.x - badgeBounds!.width).toBeGreaterThanOrEqual(3);
    expect(badgeBounds!.y - bellBounds!.y).toBeGreaterThanOrEqual(3);
    await expect.poll(() => badge.evaluate(element => parseFloat(getComputedStyle(element).borderTopRightRadius)))
      .toBeGreaterThanOrEqual(badgeBounds!.height / 2);

    await theme.click();
    await expect(page.getByRole("button", { name: "Dark", exact: true })).toBeVisible();
    await theme.click();
    await badge.click();
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
    await expect(page.getByText("No saved notifications yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Clear notifications" })).toHaveCount(0);
    await expect(page.getByText("No notifications yet.", { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("In-App header keeps compact Back and Refresh actions beside the title", async ({ page }) => {
  await page.goto("/admin/playgrounds/notification/in-app");
  const create = page.getByRole("button", { name: "Create notification", exact: true });
  const refresh = page.getByRole("button", { name: "Refresh messages", exact: true });
  await expect(create).toBeEnabled();
  for (const width of [320, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 840 });
    const back = await page.getByRole("link", { name: "Back to Notifications" }).boundingBox();
    const title = await page.getByRole("heading", { name: "In-App", exact: true }).boundingBox();
    const action = await refresh.boundingBox();
    const submit = await create.boundingBox();
    expect(action!.width).toBe(44);
    expect(action!.height).toBe(44);
    expect(back!.width).toBe(44);
    expect(back!.y).toBeCloseTo(action!.y, 0);
    expect(back!.x + back!.width).toBeLessThan(title!.x);
    expect(title!.x + title!.width).toBeLessThan(action!.x);
    expect(action!.x + action!.width).toBeLessThanOrEqual(width);
    expect(submit!.y).toBeGreaterThan(action!.y + action!.height);
    expect(submit!.height).toBeLessThan(60);
  }
});

test("Admin Diagnostics shows one current notification refresh including failures", async ({ page }) => {
  let fail = false;
  await page.route("**/api/notifications/unread-count", route => route.fulfill(
    fail ? { status: 503 } : { json: { unreadCount: 0 } },
  ));
  await page.goto("/admin");
  await page.getByRole("link", { name: "Diagnostics", exact: true }).click();
  const signalR = page.getByRole("region", { name: "SignalR", exact: true });
  await expect(signalR.getByRole("status")).toHaveText("Disconnected");
  const panel = page.getByRole("region", { name: "Notification refresh" });
  await expect(panel.getByRole("status")).toHaveText("Refreshed");
  await expect(panel.locator("dd").nth(1)).toHaveText(/^\d+ seconds? ago$/);
  await expect(panel.locator("dd").nth(2)).toHaveAttribute("title", / UTC$/);
  fail = true;
  await page.evaluate(() => window.dispatchEvent(new Event("notifications-changed")));
  await expect(panel.getByRole("status")).toHaveText("Failed");
  await expect(panel.locator("dd")).toHaveCount(3);
  await page.getByRole("link", { name: "Back to Admin" }).click();
  await expect(page.getByRole("link", { name: "Playgrounds", exact: true })).toBeVisible();
});

test("Crashlytics playground is reachable but cannot report or crash in the browser", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("link", { name: "Playgrounds", exact: true }).click();
  await page.getByRole("link", { name: "Crashlytics", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Crashlytics", exact: true })).toBeVisible();
  await expect(page.getByText("Crashlytics is not enabled for this build.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Record non-fatal test report" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Trigger test crash" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Queue message" })).toHaveCount(0);
});

test("Sentry playground is reachable but cannot send events in the browser", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("link", { name: "Playgrounds", exact: true }).click();
  await page.getByRole("link", { name: "Sentry", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/playgrounds\/sentry$/);
  await expect(page.getByRole("heading", { name: "Sentry", exact: true })).toBeVisible();
  await expect(page.getByText("Sentry is not enabled for this build.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Record non-fatal test event" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Trigger test crash" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Queue message" })).toHaveCount(0);
});

test("product search, pagination, validation and discard protection", async ({
  page,
}) => {
  await page.goto("/products");
  await expect(page.getByText("Page 1 \u00b7 12 records")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 \u00b7 12 records")).toBeVisible();
  const search = page.getByRole("textbox", { name: "Search records" });
  const empty = page.getByRole("status", { name: "No records found", exact: true });
  const summary = page.getByText("Page 1 \u00b7 0 records", { exact: true });
  await search.fill("84719036528");
  await search.blur();
  await expect(empty).toHaveText("No records found");
  await expect(empty).toBeInViewport();
  await expect(summary).toBeVisible();
  const refresh = page.waitForResponse(/\/api\/products\b/i);
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  expect((await refresh).ok()).toBe(true);
  await expect(search).toHaveValue("84719036528");
  await expect(empty).toHaveText("No records found");
  await expect(empty).toBeInViewport();
  await expect(summary).toBeVisible();
  await page.getByRole("link", { name: "Add new", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Name is required.")).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("Unsaved product");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Discard unsaved changes?")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Unsaved product",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page).toHaveURL(/\/products$/);
});
for (const [route, validation] of [
  ["roles", "Name is required."],
  ["configurationgroups", "Key is required."],
]) {
  test(`${route} required validation`, async ({ page }) => {
    await page.goto(`/${route}`);
    if (route === "configurationgroups") {
      await page.getByRole("textbox", { name: "Search records" }).fill("Default");
      await page.getByRole("button", { name: "View entries", exact: true }).click();
    }
    await page.getByRole("button", { name: "Add new", exact: true }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText(validation, { exact: true }).last(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

test("theme persists across reloads", async ({ page }) => {
  await page.goto("/home");
  await page.getByLabel(/Theme:.*Choose appearance/).click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "dark");
});
test("empty uploads reveal the first error and keep Cancel available", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/files/upload");
  const save = page.getByRole("button", { name: "Save", exact: true });
  const cancel = page.getByRole("button", { name: "Cancel", exact: true });
  await expect(save).toBeInViewport();
  await page.locator("main").evaluate(element => {
    element.scrollTop = element.scrollHeight;
  });
  await save.click();
  await expect(page.getByText("Name is required.", { exact: true })).toBeInViewport();
  await expect(cancel).toBeInViewport();
  await cancel.click();
  await expect(page).toHaveURL(/\/files$/);
});

test("user validation does not submit an incomplete account", async ({
  page,
}) => {
  let submissions = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/api/users")) {
      submissions++;
    }
  });
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/users/add");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeInViewport();
  await page.locator("main").evaluate(element => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Username is required.", { exact: true })).toBeInViewport();
  expect(submissions).toBe(0);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).toHaveURL(/\/users$/);
});

test("action groups have equal columns and at least 12px spacing", async ({
  page,
}) => {
  await page.goto("/products");
  const groups = page.locator(".action-group");
  await expect(groups.first()).toBeVisible();
  const layout = await groups.evaluateAll((elements) =>
    elements.map((element) => {
      const children = Array.from(element.children).map((child) =>
        child.getBoundingClientRect(),
      );
      return {
        gap: parseFloat(getComputedStyle(element).gap),
        widths: children.slice(0, 2).map((rect) => rect.width),
        overlaps: children.some((a, i) =>
          children.some(
            (b, j) =>
              i < j &&
              a.left < b.right &&
              a.right > b.left &&
              a.top < b.bottom &&
              a.bottom > b.top,
          ),
        ),
      };
    }),
  );
  for (const group of layout) {
    expect(group.gap).toBeGreaterThanOrEqual(12);
    expect(group.overlaps).toBe(false);
    if (group.widths.length === 2) {
      expect(Math.abs(group.widths[0] - group.widths[1])).toBeLessThan(1);
    }
  }
  await page.getByRole("textbox", { name: "Search records" }).fill("Product 1");
  await page.getByRole("link", { name: "Add new", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Search records" }),
  ).toHaveValue("Product 1");
});

test("audit logs distinguish loading from an empty first page", async ({ page }) => {
  let finishRequest!: () => void;
  const pending = new Promise<void>((resolve) => {
    finishRequest = resolve;
  });
  await page.route("**/paged?*", async (route) => {
    await pending;
    await route.fulfill({ json: { items: [], totalItems: 0 } });
  });
  const refresh = page.getByRole("button", { name: "Refresh", exact: true });
  const empty = page.getByText("No audit logs found.", { exact: true });
  try {
    await page.goto("/auditlogs");
    await expect(refresh).toBeDisabled();
    await expect(empty).toBeHidden();
  } finally {
    finishRequest();
  }
  await expect(refresh).toBeEnabled();
  await expect(empty).toBeVisible();
  await expect(page.getByText("Page 1 \u00b7 0 records", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
});

test("audit cards show readable details without horizontal scrolling", async ({ page }) => {
  await page.route("**/paged?*", async (route) => {
    await route.fulfill({ json: { items: [{
      id: "audit-example", action: "UPDATED_PRODUCT", userName: "Test user",
      createdDateTime: "2026-11-22T10:00:00Z",
      log: JSON.stringify({ name: "Example record", description: "Long detail ".repeat(40), nested: { status: "Updated" } }),
    }, { id: "plain-example", action: "CREATED", userName: "Test user", createdDateTime: "2026-11-22T09:00:00Z", log: "Plain text event" }], totalItems: 2 } });
  });
  await page.goto("/auditlogs");
  const entry = page.getByRole("article", { name: "UPDATED PRODUCT by Test user" });
  await expect(entry).toBeVisible();
  const metadataGap = await entry.evaluate(element => {
    const action = element.querySelector('.audit-action')!.getBoundingClientRect();
    const timestamp = element.querySelector('time')!.getBoundingClientRect();
    return timestamp.top - action.bottom;
  });
  expect(metadataGap).toBeGreaterThanOrEqual(12);
  await expect(entry.getByText("Example record", { exact: true })).toBeHidden();
  await entry.locator("summary").click();
  await expect(entry.getByText("Example record", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await entry.getByRole("button", { name: "View JSON" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const plain = page.getByRole("article", { name: "CREATED by Test user" });
  await plain.locator("summary").click();
  await expect(plain.getByText("Plain text event")).toBeVisible();
});

test("product history labels changed fields in readable cards", async ({ page }) => {
  await page.route("**/products/*/auditLogs", async (route) => {
    await route.fulfill({ json: [{ id: "history", action: "UPDATED", userName: "Test user", createdDateTime: "2026-11-22T10:00:00Z", data: { code: "P0", name: "Product 0", description: "Updated description" }, highLight: { description: true } }] });
  });
  await page.goto("/products");
  await page.getByRole("button", { name: "History", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("UPDATED", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Updated description", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Changed", { exact: true })).toBeVisible();
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});


test("role membership uses searchable result buttons and shared confirmation actions", async ({ page }) => {
  const role = { id: "role-layout", name: "Layout role", normalizedName: "LAYOUT ROLE" };
  const user = { id: "user-layout", userName: "Layout user", email: "layout@example.invalid" };
  let assigned = false;
  await page.route("**/api/roles**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/users/user-layout")) {
      assigned = route.request().method() === "PUT";
      await route.fulfill({ status: 204 });
      return;
    }
    await route.fulfill({ json: url.pathname.endsWith("/users") ? (assigned ? [user] : []) : url.pathname.endsWith("/role-layout") ? role : [role] });
  });
  await page.route(/\/api\/users\/?$/, route => route.fulfill({ json: [user] }));
  await page.goto("/roles");
  await page.getByRole("link", { name: "View", exact: true }).click();
  await page.getByLabel("Search users", { exact: true }).fill("Layout");
  const select = page.getByRole("button", { name: "Select Layout user", exact: true });
  await expect(select).toBeVisible();
  const bounds = await select.boundingBox();
  expect(bounds!.height).toBeGreaterThanOrEqual(48);
  await select.click();
  await expect(select).toHaveCount(0);
  await page.getByRole("button", { name: "Assign user", exact: true }).click();
  const remove = page.getByRole("button", { name: "Remove Layout user from role", exact: true });
  await remove.click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(remove).toBeVisible();
  await remove.click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("No users assigned.", { exact: true })).toBeVisible();
});
