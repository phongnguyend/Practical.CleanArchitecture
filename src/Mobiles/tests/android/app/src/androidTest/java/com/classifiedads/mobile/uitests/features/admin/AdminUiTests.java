package com.classifiedads.mobile.uitests.features.admin;

import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiObject2;
import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import org.junit.Assume;
import org.junit.Test;
import static org.junit.Assert.*;

public abstract class AdminUiTests extends MobileUiTestSupport {
    protected AdminUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    private void openPlaygrounds() {
        navigate("Admin");
        awaitLabel("Playgrounds");
        assertNull("Admin shows only its own actions", find("Web Push"));
        click("Playgrounds");
        awaitLabel("Back to Admin");
        waitFor("Notifications in Playgrounds", () -> notificationsMenuButton() != null);
        assertNull("Channels belong in the Notifications menu", find("Web Push"));
        assertNull("Choose a playground before loading a queue", find("Queue message"));
    }

    @Test
    public void locationMapGestures() {
        Assume.assumeTrue("Enable with -IncludeLocation and allow foreground location on a simulator",
            "true".equals(InstrumentationRegistry.getArguments().getString("includeLocation")));
        openPlaygrounds();
        click("Location");
        click("Find my location");
        awaitLabel("Maximize map");
        var inlineMap = locationMap().getVisibleBounds();
        for (String action : new String[]{"Find my location", "Open in Maps", "Maximize map", "Recenter", "Zoom in", "Zoom out"}) {
            var control = button(action).getVisibleBounds();
            assertTrue(action + " must float over the map", inlineMap.contains(control.centerX(), control.centerY()));
        }
        capture("location-inline");
        click("Maximize map");
        awaitLabel("Restore map");
        awaitLabel("Zoom 15");
        var map = locationMap();
        var bounds = map.getVisibleBounds();
        int x = bounds.centerX();
        int y = bounds.centerY();
        String center = mapCenter();
        device.click(x + 40, y);
        device.waitForIdle();
        assertEquals("Tapping must leave the center unchanged", center, mapCenter());
        device.swipe(x, y, x + bounds.width() / 5, y + 30, 20);
        waitFor("Map pans", () -> !center.equals(mapCenter()));
        click("Recenter");
        waitFor("Recenter restores the device position", () -> center.equals(mapCenter()));
        locationMap().pinchOpen(0.55f);
        waitFor("Pinch zooms in", () -> findPattern("Zoom 1[6-9]") != null);
        click("Recenter");
        awaitLabel("Zoom 15");
        click("Zoom in");
        awaitLabel("Zoom 16");
        click("Restore map");
        awaitLabel("Maximize map");
        click("Maximize map");
        awaitLabel("Zoom 16");
        click("Zoom out");
        awaitLabel("Zoom 15");
        click("Restore map");
        click("Back to Playgrounds");
        awaitLabel("Back to Admin");
    }

    private UiObject2 locationMap() {
        var map = find("Location map");
        if (map == null) {
            // Android WebView exposes the marker label but omits its region's name.
            var marker = find("Current location");
            assertNotNull("Expected a labelled map or current location marker", marker);
            map = marker.getParent();
        }
        assertNotNull("Expected a map viewport", map);
        return map;
    }

    private String mapCenter() {
        var node = findPattern("Center: .*");
        assertNotNull("Map center must be visible", node);
        return node.getText() != null ? node.getText() : node.getContentDescription();
    }

    @Test
    public void locationOpensAndReturnsToPlaygrounds() {
        openPlaygrounds();
        click("Location");
        awaitLabel("Back to Playgrounds");
        awaitLabel("Find my location");
        assertNull("Maps must wait for a location request", find("Open in Maps"));
        click("Back to Playgrounds");
        awaitLabel("Back to Admin");
    }

    private void assertSideBySide(String first, String second) {
        var left = button(first).getVisibleBounds();
        var right = button(second).getVisibleBounds();
        assertTrue(first + " and " + second + " must have space between them", left.right < right.left);
        assertTrue(first + " and " + second + " must share a row", left.top < right.bottom && right.top < left.bottom);
    }

    @Test
    public void mediaOpensAndReturnsToPlaygrounds() {
        openPlaygrounds();
        click("Media");
        awaitLabel("Back to Playgrounds");
        for (String tool : new String[]{"Take picture", "Record voice", "Record video", "Record screen", "Scan QR", "Draw signature"}) {
            awaitLabel(tool);
        }
        capture("media-tools");
        for (String[] pair : new String[][]{
            {"Take picture", "Record voice"}, {"Record video", "Record screen"}, {"Scan QR", "Draw signature"}
        }) {
            assertSideBySide(pair[0], pair[1]);
        }
        click("Draw signature");
        awaitLabel("Preview");
        assertSideBySide("Undo", "Clear");
        capture("signature-controls");
        click("Back to Media");
        awaitLabel("Scan QR");
        click("Back to Playgrounds");
        awaitLabel("Back to Admin");
    }

    @Test
    public void contactsOpenBelowCalendarAndReturnToPlaygrounds() {
        openPlaygrounds();
        assertTrue("Contacts comes after Calendar",
                button("Contacts").getVisibleBounds().top >= button("Calendar").getVisibleBounds().bottom);
        click("Contacts");
        awaitLabel("Back to Playgrounds");
        assertCompactAction("Refresh");
        click("Refresh");
        waitFor("Contacts directory or access request", () ->
                find("Add contact") != null ||
                (find("Allow contacts access") != null && find("Open settings") != null));
        if (find("Add contact") != null) {
            assertFloatingCreate("Add contact");
            click("Phone");
            click("Email");
            click("All");
        } else {
            awaitLabel("Allow contacts access");
            awaitLabel("Open settings");
            assertNull("Wait for permission before showing contact data", find("Add contact"));
        }
        click("Back to Playgrounds");
        awaitLabel("Contacts");
        awaitLabel("Back to Admin");
        click("Home");
        awaitLabel("Practical.CleanArchitecture");
    }

    @Test
    public void calendarOpensAndReturnsToPlaygrounds() {
        openPlaygrounds();
        var menuBack = button("Back to Admin").getVisibleBounds();
        click("Calendar");
        awaitLabel("Back to Playgrounds");
        awaitLabel("Refresh");
        assertNotNull("Calendar keeps the app title", findPattern("CLASSIFIED ADS \\([^)]+\\)"));
        assertNotNull("Calendar keeps the theme control", findPattern("(?i)Theme.*"));
        for (String label : new String[]{"Home", "Admin", "Notifications", "Open menu"}) {
            assertTrue(label + " stays in the footer",
                button(label).getVisibleBounds().top > device.getDisplayHeight() * 0.7);
        }
        assertCompactAction("Back to Playgrounds");
        assertCompactAction("Refresh");
        var back = button("Back to Playgrounds").getVisibleBounds();
        var refresh = button("Refresh").getVisibleBounds();
        assertEquals("Calendar uses the Playgrounds left inset", menuBack.left, back.left, 2);
        assertEquals("Calendar uses the Playgrounds header height", menuBack.centerY(), back.centerY(), 2);
        assertEquals("Back and Refresh align", back.centerY(), refresh.centerY(), 2);
        click("Refresh");
        waitFor("Calendar content loads below its controls", () ->
            find("Next month") != null || find("Allow calendar access") != null);
        if (find("Allow calendar access") == null) {
            if (find("Add event") != null) {
                assertFloatingCreate("Add event");
                click("Add event");
                awaitLabel("Cancel");
                awaitLabel("Save");
                click("Cancel");
                waitFor("Cancelled event returns to Calendar", () ->
                        find("Cancel") == null && find("Calendar view") != null);
            }
            verifyCalendarViews();
        }
        click("Open menu");
        awaitLabel("Close menu");
        awaitLabel("Products");
        click("Close menu");
        waitFor("Drawer closes without leaving Calendar", () ->
            find("Close menu") == null && find("Refresh") != null && find("Back to Playgrounds") != null);
        click("Back to Playgrounds");
        awaitLabel("Back to Admin");
        awaitLabel("Calendar");
        assertCompactAction("Back to Admin");
        click("Calendar");
        awaitLabel("Back to Playgrounds");
        click("Notifications");
        awaitLabel("Refresh inbox");
        assertCompactAction("Refresh inbox");
        click("Refresh inbox");
        click("Home");
        awaitLabel("Practical.CleanArchitecture");
    }

    private UiObject2 firstDay() {
        UiObject2 day = findPattern("Day 1, .+, [0-9]+ events?");
        if (day != null) {
            return day;
        }
        // WebView can expose the visible day number in place of its accessible label.
        return visibleMatches("^1$").stream()
                .filter(node -> node.isClickable() && node.getVisibleBounds().top < device.getDisplayHeight() / 2)
                .findFirst().orElse(null);
    }

    private void verifyCalendarViews() {
        waitFor("Month grid shows the first day", () -> firstDay() != null);
        int detailsHeight = firstDay().getVisibleBounds().height();
        selectCalendarView("Compact");
        int compactHeight = firstDay().getVisibleBounds().height();
        assertTrue("Compact uses less space than Details", compactHeight < detailsHeight);
        selectCalendarView("Stacked");
        int stackedHeight = firstDay().getVisibleBounds().height();
        assertTrue("Stacked reserves space for event bars",
            stackedHeight > compactHeight && stackedHeight < detailsHeight);
        selectCalendarView("List");
        assertNull("List hides the month grid", firstDay());
        click("Next month");
        awaitLabel("Calendar view");
        assertNull("List stays selected across month changes", firstDay());
        click("Today");
        awaitLabel("Calendar view");
        selectCalendarView("Details");
        assertEquals("Details restores the expanded grid", detailsHeight, firstDay().getVisibleBounds().height());
    }

    private void selectCalendarView(String mode) {
        click("Calendar view");
        awaitLabel("Compact");
        awaitLabel("Stacked");
        awaitLabel("Details");
        awaitLabel("List");
        click(mode);
        waitFor("Calendar view menu closes", () -> find("Compact") == null && find("Calendar view") != null);
    }

    private void openNotificationPlaygrounds() {
        openPlaygrounds();
        openNotificationsMenu();
        assertNull("Diagnostics stay on Playgrounds", find("Crashlytics"));
    }

    private void backToPlaygrounds() {
        click("Back to Playgrounds");
        awaitLabel("Back to Admin");
        waitFor("Notifications in Playgrounds", () -> notificationsMenuButton() != null);
        assertNull("Leaving a playground removes its actions", find("Queue message"));
    }

    private void openCrashlytics() {
        openPlaygrounds();
        scrollToControl("Crashlytics");
        click("Crashlytics");
        scrollToControl("Record non-fatal test report");
    }

    @Test
    public void crashlyticsPlaygroundReplacesNotificationQueue() {
        openCrashlytics();
        assertNull("Crashlytics is not a notification queue", find("Queue message"));
        boolean available = button("Record non-fatal test report").isEnabled();
        assertEquals("Disabled reporting is explained in the playground", !available,
            contains("Crashlytics is not enabled for this build."));
        UiObject2 crash = find("Trigger test crash");
        assertNotNull("The crash action is offered next to the test report", crash);
        assertEquals("The crash action requires Crashlytics", available, actionable(crash).isEnabled());
        capture("crashlytics-playground");
        backToPlaygrounds();
    }

    @Test
    public void crashlyticsRecordsNonFatalTestReport() {
        Assume.assumeTrue("Enable with -IncludeCrashlyticsReports; queues a synthetic Firebase report",
            "true".equals(InstrumentationRegistry.getArguments().getString("includeCrashlyticsReports")));
        openCrashlytics();
        String record = "Record non-fatal test report";
        assertTrue("Install a Crashlytics-enabled build to test recording", button(record).isEnabled());
        click(record);
        awaitLabel("Test report recorded locally. Check Firebase for delivery.");
        assertEquals("Recording a non-fatal report leaves the app open", packageName, device.getCurrentPackageName());
        capture("crashlytics-non-fatal-report");
    }

    @Test
    public void crashlyticsTestCrashCanBeCancelled() {
        openCrashlytics();
        UiObject2 crash = find("Trigger test crash");
        Assume.assumeTrue("Requires a build with Crashlytics configured",
            crash != null && actionable(crash).isEnabled());
        click("Trigger test crash");
        String warning = "Crash this app now? Reopen it to send the test report.";
        awaitLabel(warning);
        capture("crashlytics-crash-confirmation");
        waitFor("Clickable Cancel in the crash confirmation", () -> {
            UiObject2 cancel = findPattern("(?i)^Cancel$");
            if (cancel == null) {
                return false;
            }
            actionable(cancel).click();
            return true;
        });
        waitFor("Crash confirmation closes without terminating the app", () ->
            !contains(warning) && packageName.equals(device.getCurrentPackageName())
                && find("Record non-fatal test report") != null);
    }

    private void openSentry() {
        openPlaygrounds();
        scrollToControl("Sentry");
        click("Sentry");
        scrollToControl("Record non-fatal test event");
    }

    @Test
    public void sentryPlaygroundReplacesNotificationQueue() {
        openSentry();
        assertNull("Sentry is not a notification queue", find("Queue message"));
        boolean available = button("Record non-fatal test event").isEnabled();
        assertEquals("Disabled reporting is explained in the playground", !available,
            contains("Sentry is not enabled for this build."));
        UiObject2 crash = find("Trigger test crash");
        assertNotNull("The crash action is offered next to the test event", crash);
        assertEquals("The crash action requires Sentry", available, actionable(crash).isEnabled());
        capture("sentry-playground");
        backToPlaygrounds();
    }

    @Test
    public void sentryRecordsNonFatalTestEvent() {
        Assume.assumeTrue("Enable with -IncludeSentryReports; queues a synthetic Sentry event",
            "true".equals(InstrumentationRegistry.getArguments().getString("includeSentryReports")));
        openSentry();
        String record = "Record non-fatal test event";
        assertTrue("Install a build with Sentry configured to test recording", button(record).isEnabled());
        click(record);
        awaitLabel("Test event recorded locally. Check Sentry for delivery.");
        assertEquals("Recording a non-fatal event leaves the app open", packageName, device.getCurrentPackageName());
        capture("sentry-non-fatal-event");
    }

    @Test
    public void sentryTestCrashCanBeCancelled() {
        openSentry();
        UiObject2 crash = find("Trigger test crash");
        Assume.assumeTrue("Requires a build with Sentry configured",
            crash != null && actionable(crash).isEnabled());
        click("Trigger test crash");
        String warning = "Crash this app now? Reopen it to send the test report.";
        awaitLabel(warning);
        capture("sentry-crash-confirmation");
        waitFor("Clickable Cancel in the crash confirmation", () -> {
            UiObject2 cancel = findPattern("(?i)^Cancel$");
            if (cancel == null) {
                return false;
            }
            actionable(cancel).click();
            return true;
        });
        waitFor("Crash confirmation closes without terminating the app", () ->
            !contains(warning) && packageName.equals(device.getCurrentPackageName())
                && find("Record non-fatal test event") != null);
    }

    @Test
    public void diagnosticsShowsNotificationRefresh() {
        navigate("Admin");
        click("Diagnostics");
        awaitLabel("Notification refresh");
        awaitLabel("Last refresh status");
        awaitLabel("Refreshed");
        awaitLabel("Last refresh started");
        awaitLabel("Last refresh finished");
        scrollToText("SignalR");
        awaitLabel("Connection status");
        scrollToText("Connected");
        awaitLabel("Connected");
        scrollToText("Authentication");
        scrollToText("Access token issued");
        scrollToText("Access token expires");
        scrollToText("Refresh token status");
        scrollToText("Available");
        scrollToText("Refresh token issued");
        scrollToText("Refresh token expires");
        scrollToText("Reauthenticate");
        assertTrue("Reauthentication must be available", button("Reauthenticate").isEnabled());
        scrollToHeader("Back to Admin");
        click("Back to Admin");
        awaitLabel("Playgrounds");
    }

    @Test
    public void playgroundsReturnToAdmin() {
        openPlaygrounds();
        capture("playgrounds");
        click("Back to Admin");
        // Both screens show "Playgrounds" while the list is being dismissed.
        waitFor("Admin replaces the playground list", () ->
            find("Back to Admin") == null && notificationsMenuButton() == null && find("Playgrounds") != null);
        capture("admin");
    }

    @Test
    public void notificationPlaygroundsReturnToList() {
        openNotificationPlaygrounds();
        for (String channel : new String[] { "Web Push", "Mobile Push", "In-App", "Email", "SMS" }) {
            scrollToControl(channel);
            click(channel);
            awaitLabel("Back to Notifications");
            awaitLabel((channel.equals("Mobile Push") || channel.equals("Web Push") || channel.equals("In-App")) ? "Title" : channel.equals("Email") ? "From" : "Phone number");
            assertNull("Individual playground hides the parent menu", find("Back to Admin"));
            click("Back to Notifications");
            awaitLabel("Back to Playgrounds");
            awaitLabel("Web Push");
            assertNull("Channel form closes", find("Back to Notifications"));
        }
        backToPlaygrounds();
        // The footer bell opens the inbox even when Playgrounds also lists Notifications.
        click("Notifications");
        awaitLabel("Refresh inbox");
    }

    @Test
    public void emailPlaygroundNavigationAndValidation() {
        messagePlayground("Email", "From");
    }

    @Test
    public void smsPlaygroundNavigationAndValidation() {
        messagePlayground("SMS", "Phone number");
    }

    private void messagePlayground(String channel, String firstField) {
        openNotificationPlaygrounds();
        click(channel);
        awaitLabel(firstField);
        scrollToPageAction("Queue message");
        waitFor("Queue is available", () -> button("Queue message").isEnabled());
        click("Queue message");
        showValidation("Complete all required fields.");
        assertTrue("An empty message is rejected", contains("Complete all required fields."));
        scrollToHeader("Refresh queue");
        click("Refresh queue");
        waitFor("Queue refresh completes", () -> button("Refresh queue").isEnabled());
        scrollToText("Recent messages");
        assertTrue("Queue history is visible", contains("Recent messages"));
        capture(channel.toLowerCase() + "-playground");
    }

    private void showValidation(String text) {
        scrollToText(text);
    }

    @Test
    public void mobilePushPlaygroundNavigationAndValidation() {
        pushPlayground("Mobile Push");
    }

    @Test
    public void webPushPlaygroundNavigationAndValidation() {
        pushPlayground("Web Push");
    }

    @Test
    public void webPushPlaygroundQueuesBrowserNotification() {
        Assume.assumeTrue("Enable with -IncludePushDelivery; sends to the signed-in user's subscribed browsers",
            "true".equals(InstrumentationRegistry.getArguments().getString("includePushDelivery")));
        String title = "Mobile Web Push test " + InstrumentationRegistry.getArguments().getString("runId", "manual");
        openNotificationPlaygrounds();
        click("Web Push");
        awaitLabel("Title");
        enterText(0, title);
        enterText(1, "Test notification sent from the " + app + " mobile playground.");
        scrollToPageAction("Queue message");
        waitFor("Queue message is ready", () -> button("Queue message").isEnabled());
        click("Queue message");
        waitFor("Message is accepted by the API", () -> contains("Message queued"));
        scrollToText("Recent messages");
        scrollToText(title);
        assertTrue("Queued notification appears in history", contains(title));
        capture("web-push-delivery-queued");
    }

    @Test
    public void inAppPlaygroundNavigationAndValidation() {
        openNotificationPlaygrounds();
        scrollToControl("In-App");
        click("In-App");
        awaitLabel("Title");
        scrollToPageAction("Create notification");
        waitFor("Inbox is ready", () -> button("Create notification").isEnabled());
        click("Create notification");
        showValidation("Title and message are required.");
        scrollToHeader("Refresh messages");
        click("Refresh messages");
        scrollToText("Recent messages");
        capture("in-app-playground");
    }

    private void pushPlayground(String channel) {
        openNotificationPlaygrounds();
        click(channel);
        awaitLabel("Title");
        scrollToPageAction("Queue message");
        waitFor("Queue message is ready", () -> button("Queue message").isEnabled());
        click("Queue message");
        showValidation("Title and message are required.");
        assertTrue("Empty messages cannot be queued", contains("Title and message are required."));
        scrollToHeader("Refresh queue");
        click("Refresh queue");
        waitFor("Queue refresh completes", () -> button("Refresh queue").isEnabled());
        scrollToText("Recent messages");
        assertTrue("Queue history is available", contains("Recent messages"));
        capture(channel.toLowerCase().replace(" ", "-") + "-playground");
    }
}
