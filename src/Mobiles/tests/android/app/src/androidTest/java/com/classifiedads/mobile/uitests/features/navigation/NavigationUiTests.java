package com.classifiedads.mobile.uitests.features.navigation;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import android.graphics.Point;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.Configurator;
import androidx.test.uiautomator.Direction;
import androidx.test.uiautomator.UiObject2;
import java.util.Comparator;
import org.junit.Assume;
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

    private boolean auditPageIsEmpty() {
        waitFor("Audit results or an explicit empty state", () ->
            find("View event details") != null || find("No audit logs found.") != null);
        if (find("No audit logs found.") == null) {
            return false;
        }
        awaitLabel("Page 1 \u00b7 0 records");
        assertFalse("An empty page has no previous page", button("Previous").isEnabled());
        assertFalse("An empty page has no next page", button("Next").isEnabled());
        return true;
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
        openRecordList("Audit logs");
        assertNoApiError("Audit logs");
        Assume.assumeFalse("Scrolling requires audit events", auditPageIsEmpty());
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
        openRecordList("Audit logs");
        assertNoApiError("Audit logs");
        click("Refresh");
        ready();
        assertNoApiError("Audit logs after refresh");
        boolean empty = auditPageIsEmpty();
        assertFirstPageControls("records");
        if (!empty && button("Next").isEnabled()) {
            click("Next");
            scrollToPage(2, "records");
            waitFor("Previous page is available", () -> button("Previous").isEnabled());
            capture("audit-pagination-page-two");
            click("Previous");
            scrollToPage(1, "records");
        }
        capture("audit-logs-page");
        navigate("Home");
        awaitLabel("Practical.CleanArchitecture");
    }

    @Test public void auditEventDetailsExpandAndCollapse() throws Exception {
        openRecordList("Audit logs");
        assertNoApiError("Audit logs");
        assertCompactAction("Refresh");
        Assume.assumeFalse("Expanding details requires an audit event", auditPageIsEmpty());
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
            openRecordList(title);
            String action = title.equals("Files") ? "Upload file"
                : title.equals("Configuration Groups") ? "Add group" : "Add new";
            assertFloatingCreate(action);
            if (title.equals("Files")) {
                capture("files-upload-action");
            }
            scrollToPage(1, "records");
            assertFloatingCreate(action);
            assertNoApiError(title);
        }
    }
}
