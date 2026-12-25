import { test, expect } from "@playwright/test";

test.use({ timezoneId: "Asia/Bangkok", locale: "en-US" });

for (const channel of ["mobile-push", "web-push", "in-app", "email", "sms"] as const) {
  test(`${channel} playground validates, saves, and fits a narrow screen`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.setViewportSize({ width: 320, height: 800 });
    await page.addInitScript(() => {
      localStorage.setItem("oidc.user:https://localhost:44367:ClassifiedAds.React", JSON.stringify({
        access_token: "local-ui-fixture", token_type: "Bearer", expires_at: Math.floor(Date.now() / 1000) + 3600,
        profile: { sub: "ui-fixture", preferred_username: "Test user" },
      }));
    });
    const inApp = channel === "in-app";
    const action = inApp ? "Create notification" : "Queue message";
    const webPush = channel === "web-push";
    const push = channel === "mobile-push" || webPush;
    const endpoint = inApp ? "/api/notifications/playgrounds/inapp" : webPush ? "/api/notifications/playgrounds/webpush" : push ? "/api/notifications/playground" : `/api/notifications/playgrounds/${channel}`;
    let payload: Record<string, string> | undefined;
    const items: Record<string, unknown>[] = [];
    await page.route("https://localhost:44312/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === endpoint) {
        if (route.request().method() === "POST") {
          payload = route.request().postDataJSON();
          items.push({ id: "queued", title: payload!.title || payload!.subject || "SMS", body: payload!.body, recipient: payload!.recipient, status: inApp ? "Unread" : "Pending", attempts: 0, createdAt: "2026-01-02T01:00:00+07:00", pending: 0, completed: 0, failed: 0 });
          items.push(
            { ...items[0], id: "same-day", body: "Just after midnight", createdAt: "2026-01-01T17:00:00" },
            { ...items[0], id: "previous-day", body: "Before midnight", createdAt: "2026-01-01T16:59:59Z" },
          );
          await route.fulfill({ status: inApp ? 200 : 202, json: { id: "queued" } });
          return;
        }
        await route.fulfill({ json: inApp ? { items } : { provider: "Fake", deviceCount: 0, items } });
        return;
      }
      if (route.request().method() === "GET" && [
        "/api/notifications/playground",
        "/api/notifications/playgrounds/webpush",
        "/api/notifications/playgrounds/email",
        "/api/notifications/playgrounds/sms",
      ].includes(path)) {
        await route.fulfill({ json: { provider: "Fake", deviceCount: 0, items: [] } });
        return;
      }
      await route.fulfill({ status: path.includes("/hubs/") ? 503 : 200, json: [] });
    });
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Admin" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Web Push" })).toHaveCount(0);
    await page.getByRole("link", { name: "Playgrounds", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Playgrounds" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Web Push" })).toHaveCount(0);
    await page.getByRole("main").getByRole("link", { name: "Notifications", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sentry" })).toHaveCount(0);
    await page.getByRole("link", { name: inApp ? "In-App" : webPush ? "Web Push" : push ? "Mobile Push" : channel === "email" ? "Email" : "SMS", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/playgrounds/notification/${channel}$`));
    await expect(page.getByRole("link", { name: "Back to Notifications" })).toBeVisible();
    await expect(page.getByRole("button", { name: action })).toBeEnabled();
    await page.getByRole("button", { name: action }).click();
    await expect(page.getByRole("alert")).toHaveText(inApp || push ? "Title and message are required." : "Complete all required fields.");
    expect(payload).toBeUndefined();
    if (channel === "email") {
      await page.getByLabel("From", { exact: true }).fill(" sender@example.com ");
      await page.getByLabel("To", { exact: true }).fill(" recipient@example.com ");
      await page.getByLabel("Subject", { exact: true }).fill(" Subject ");
    } else if (channel === "sms") {
      await page.getByLabel("Phone number", { exact: true }).fill(" +15551234567 ");
    } else {
      await page.getByLabel("Title", { exact: true }).fill(" Title ");
    }
    await page.getByLabel("Message", { exact: true }).fill(" Message ");
    await page.getByRole("button", { name: action }).click();
    await expect(page.getByText(inApp ? "Notification created." : "Message queued. ID: queued", { exact: true })).toBeVisible();
    expect(payload?.body).toBe("Message");
    if (webPush) {
      await expect(page.getByText(/Browser subscriptions: 0/)).toBeVisible();
    }
    if (push || inApp) {
      expect(payload).toEqual({ title: "Title", body: "Message" });
    } else {
      expect(payload?.recipient).toBe(channel === "email" ? "recipient@example.com" : "+15551234567");
    }
    await page.getByRole("button", { name: inApp ? "Refresh messages" : "Refresh queue" }).click();
    const message = page.getByRole("main").getByRole("article").filter({ has: page.getByText("Message", { exact: true }) });
    await expect(message).toBeVisible();
    await expect(page.locator("main .message-day")).toHaveText(["Jan 2, 2026", "Jan 1, 2026"]);
    await expect(page.locator("main .message-count")).toHaveText(["2", "1"]);
    await expect(page.locator("main .message-date, main article")).toHaveText([
      /Jan 2, 2026/, /Message/, /Just after midnight/, /Jan 1, 2026/, /Before midnight/,
    ]);
    await expect(page.getByRole("article", { name: "Error", exact: true })).toHaveCount(0);
    if (inApp) {
      await expect(message).toContainText("Unread");
      await expect(page.getByText(/Provider:|Attempts:|Registered devices/)).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const buttons = await page.locator("form button").evaluateAll(nodes => nodes.map(node => {
      const bounds = node.getBoundingClientRect();
      return { left: bounds.left, right: bounds.right, height: bounds.height };
    }));
    for (const button of buttons) {
      expect(button.left).toBeGreaterThanOrEqual(0);
      expect(button.right).toBeLessThanOrEqual(320);
      expect(button.height).toBeGreaterThanOrEqual(48);
    }
    await page.getByRole("link", { name: "Back to Notifications" }).click();
    await expect(page).toHaveURL(/\/admin\/playgrounds\/notification$/);
    await page.getByRole("link", { name: "Back to Playgrounds" }).click();
    await expect(page.getByRole("heading", { name: "Playgrounds" })).toBeVisible();
    await expect(page.getByRole("button", { name: action })).toHaveCount(0);
    await page.getByRole("link", { name: "Back to Admin" }).click();
    await expect(page.getByRole("heading", { name: "Admin" })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
}
