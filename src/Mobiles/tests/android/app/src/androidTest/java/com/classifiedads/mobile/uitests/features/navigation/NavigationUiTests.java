package com.classifiedads.mobile.uitests.features.navigation;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import android.graphics.Point;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.Configurator;
import androidx.test.uiautomator.Direction;
import androidx.test.uiautomator.UiObject2;
import java.util.Comparator;
import org.junit.Test;
import static org.junit.Assert.*;

public abstract class NavigationUiTests extends MobileUiTestSupport {
    protected NavigationUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    private void assertNoApiError(String title) {
        assertFalse("API error on " + title, contains("Request failed") || contains("Session expired")
            || contains("Network error") || contains("Error loading discovery document") || contains("Connection failure"));
    }

    private int middleRowY() {
        int center = device.getDisplayHeight() / 2;
        var rows = device.findObjects(By.pkg(packageName).text("View event details"));
        if (rows.isEmpty()) {
            rows = device.findObjects(By.pkg(packageName).desc("View event details"));
        }
        return rows.stream()
            .map(node -> node.getVisibleBounds().centerY())
            .min(Comparator.comparingInt(y -> Math.abs(y - center)))
            .orElseThrow(() -> new AssertionError("Expected an audit row in the viewport"));
    }

    @Test
    public void scrollingHidesAndRestoresWorkspaceBars() {
        navigate("Audit logs");
        ready();
        assertNoApiError("Audit logs");
        awaitLabel("Open menu");
        int x = device.getDisplayWidth() / 2;
        int height = device.getDisplayHeight();
        Configurator config = Configurator.getInstance();
        long previousTimeout = config.getWaitForIdleTimeout();
        int rowY;
        try {
            // Inspect the scrolling state before the workspace settles.
            config.setWaitForIdleTimeout(0);
            // Slow down at the end of the drag so the list settles before the idle timer.
            Point stop = new Point(x, height / 3);
            device.swipe(new Point[]{new Point(x, height * 3 / 4), new Point(x, stop.y + dp(6)), stop}, 32);
            android.os.SystemClock.sleep(120);
            refreshAccessibility();
            assertNull("Hide header during vertical scrolling", findPattern("(?i)Theme.*"));
            assertNull("Hide footer during vertical scrolling", find("Open menu"));
            rowY = middleRowY();
        } finally {
            config.setWaitForIdleTimeout(previousTimeout);
        }
        waitFor("Header and footer return after scrolling", () ->
            findPattern("(?i)Theme.*") != null && find("Open menu") != null);
        assertEquals("Restoring the bars must not move the audit rows", rowY, middleRowY(), dp(2));
        click("Home");
        awaitLabel("Practical.CleanArchitecture");
    }

    @Test public void auditLogsLoadRefreshAndReturnHome() {
        navigate("Audit logs");
        ready();
        assertNoApiError("Audit logs");
        click("Refresh");
        ready();
        assertNoApiError("Audit logs after refresh");
        int footerTop = button("Open menu").getVisibleBounds().top;
        scrollToText("Page 1");
        scrollToText("Next");
        UiObject2 content = device.findObjects(By.scrollable(true).pkg(packageName)).stream()
            .filter(node -> node.getVisibleBounds().height() > node.getVisibleBounds().width())
            .findFirst().orElse(null);
        if (content != null) {
            int verticalMargin = content.getVisibleBounds().height() / 5;
            // Use a touch gesture: WebView accessibility scrolling can stop with
            // the pagination controls only partially inside the viewport.
            for (int attempt = 0; attempt < 5; attempt++) {
                android.graphics.Rect bounds = content.getVisibleBounds();
                device.swipe(bounds.centerX(), bounds.bottom - verticalMargin,
                    bounds.centerX(), bounds.top + verticalMargin, 30);
                device.waitForIdle();
                android.os.SystemClock.sleep(200);
                if (button("Next").getVisibleBounds().height() >= dp(48) - 2) {
                    break;
                }
            }
        }
        // Check the final layout with the navigation bars fully restored.
        waitFor("Footer returns to its original position", () -> {
            UiObject2 menu = find("Open menu");
            return menu != null && Math.abs(button("Open menu").getVisibleBounds().top - footerTop) <= dp(2);
        });
        // WebView accessibility bounds can lag behind the final scroll animation.
        waitFor("Pagination buttons are fully visible", () ->
            button("Previous").getVisibleBounds().height() >= dp(48) - 2
                && button("Next").getVisibleBounds().height() >= dp(48) - 2);
        android.graphics.Rect previous = button("Previous").getVisibleBounds();
        android.graphics.Rect next = button("Next").getVisibleBounds();
        assertTrue("Pagination clears the footer", Math.max(previous.bottom, next.bottom) <= footerTop);
        assertTrue("Pagination buttons have equal widths", Math.abs(previous.width() - next.width()) <= dp(2));
        assertTrue("Pagination buttons align vertically", Math.abs(previous.top - next.top) <= dp(2));
        assertTrue("Pagination buttons have a 12dp gap", next.left - previous.right >= dp(12) - 2);
        assertTrue("Pagination touch targets are at least 48dp", previous.height() >= dp(48) - 2 && next.height() >= dp(48) - 2);
        assertFalse("Previous is disabled on page one", button("Previous").isEnabled());
        if (button("Next").isEnabled()) {
            click("Next");
            scrollToText("Page 2");
            waitFor("Previous page is available", () -> button("Previous").isEnabled());
            capture("audit-pagination-page-two");
            click("Previous");
            scrollToText("Page 1");
        }
        capture("audit-logs-page");
        navigate("Home");
        awaitLabel("Practical.CleanArchitecture");
    }

    @Test public void auditEventDetailsExpandAndCollapse() throws Exception {
        navigate("Audit logs");
        ready();
        assertNoApiError("Audit logs");
        assertCompactAction("Refresh");
        scrollToText("View event details");
        capture("audit-events-collapsed");
        String expand = "View event details";
        // WebView can expose lower rows covered by the fixed footer.
        waitFor("An audit event above the footer", () -> {
            int footerTop = button("Open menu").getVisibleBounds().top;
            UiObject2 first = visibleMatches(expand).stream()
                .filter(node -> node.getVisibleBounds().bottom <= footerTop)
                .min(Comparator.comparingInt(node -> node.getVisibleBounds().top)).orElse(null);
            if (first == null) {
                return false;
            }
            actionable(first).click();
            return true;
        });
        awaitLabel("Hide event details");
        capture("audit-event-expanded");
        scrollToText("Full data");
        awaitLabel("Full data");
        String toggle = "Hide event details";
        for (int attempt = 0; attempt < 30 && find("Refresh") == null; attempt++) {
            UiObject2 content = device.findObjects(By.scrollable(true).pkg(packageName)).stream()
                .max(Comparator.comparingInt(node -> node.getVisibleBounds().height())).orElse(null);
            assertNotNull("Scrollable audit details", content);
            content.scroll(Direction.UP, .8f);
        }
        awaitLabel(toggle);
        click(toggle);
        awaitLabel(expand);
        capture("audit-event-collapsed-again");
    }

    @Test
    public void notificationsOpenInboxAndReturnHome() {
        click("Notifications");
        awaitLabel("Refresh inbox");
        assertNull("SignalR status belongs in Diagnostics", findPattern("^(Connected|Connecting|Reconnecting|Disconnected)( to NotificationHub)?$"));
        assertNull("Notifications must not leave the previous record list visible", find("Refresh"));
        capture("notifications-page");
        navigate("Home");
        awaitLabel("Practical.CleanArchitecture");
    }

    @Test public void resourceListsLoadWithoutApiErrors() throws Exception {
        for (String title : new String[]{"Products", "Files", "Users", "Roles", "Configuration Groups"}) {
            home();
            navigate(title);
            ready();
            String action = title.equals("Files") ? "Upload file"
                : title.equals("Configuration Groups") ? "Add group" : "Add new";
            assertFloatingCreate(action);
            if (title.equals("Files")) {
                capture("files-upload-action");
            }
            scrollToText("Page 1");
            assertFloatingCreate(action);
            assertNoApiError(title);
        }
    }
}
