package com.classifiedads.mobile.uitests.features.admin;

import androidx.test.uiautomator.By;
import androidx.test.uiautomator.Direction;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import androidx.test.platform.app.InstrumentationRegistry;
import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import java.util.Comparator;
import org.junit.Test;
import org.junit.Assume;
import static org.junit.Assert.*;

public abstract class AdminUiTests extends MobileUiTestSupport {
    protected AdminUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    private void openPlaygrounds() {
        UiObject2 adminTab = null;
        for (int attempt = 0; attempt < 12; attempt++) {
            UiObject2 tabs = navigationTabs();
            adminTab = tabs.findObject(By.desc("Admin"));
            if (adminTab == null) {
                adminTab = tabs.findObject(By.text("Admin"));
            }
            if (adminTab != null && adminTab.getVisibleBounds().width() >= dp(32)
                && adminTab.getVisibleBounds().height() >= dp(16)) {
                break;
            }
            adminTab = null;
            tabs.scroll(Direction.RIGHT, .7f);
        }
        assertNotNull("Visible Admin navigation tab", adminTab);
        waitFor("Admin navigation completes", () -> {
            if (contains("Playgrounds")) {
                return true;
            }
            UiObject2 tabs = navigationTabs();
            UiObject2 currentTab = tabs.findObject(By.desc("Admin"));
            if (currentTab == null) {
                currentTab = tabs.findObject(By.text("Admin"));
            }
            if (currentTab == null) {
                return false;
            }
            actionable(currentTab).click();
            return device.wait(Until.hasObject(By.pkg(packageName).text("Playgrounds")), 1000)
                || contains("Playgrounds");
        });
        assertDefaultPlayground();
        click("Playgrounds");
        assertDefaultPlayground();
    }

    private UiObject2 navigationTabs() {
        UiObject2 tabs = device.findObjects(By.scrollable(true).pkg(packageName)).stream()
            .filter(node -> node.getVisibleBounds().width() > node.getVisibleBounds().height() * 2)
            .min(Comparator.comparingInt(node -> node.getVisibleBounds().top)).orElse(null);
        assertNotNull("Horizontal navigation", tabs);
        return tabs;
    }

    private void assertDefaultPlayground() {
        String description = "Queue a notification for your own subscribed browsers.";
        waitFor("Admin opens the Web Push playground by default", () -> contains(description));
        awaitLabel("Playgrounds");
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
        if (crash != null) {
            assertEquals("The crash action requires Crashlytics", available, actionable(crash).isEnabled());
        }
        capture("crashlytics-playground");
        click("Playgrounds");
        assertDefaultPlayground();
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
        Assume.assumeTrue("Requires a Crashlytics-enabled development build with the test crash action",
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
        click("Playgrounds");
        assertDefaultPlayground();
    }

    @Test
    public void sentryRecordsNonFatalTestEvent() {
        Assume.assumeTrue("Enable with -IncludeSentryReports; queues a synthetic Sentry event",
            "true".equals(InstrumentationRegistry.getArguments().getString("includeSentryReports")));
        openSentry();
        String record = "Record non-fatal test event";
        assertTrue("Install a release build with Sentry configured to test recording", button(record).isEnabled());
        click(record);
        awaitLabel("Test event recorded locally. Check Sentry for delivery.");
        assertEquals("Recording a non-fatal event leaves the app open", packageName, device.getCurrentPackageName());
        capture("sentry-non-fatal-event");
    }

    @Test
    public void sentryTestCrashCanBeCancelled() {
        openSentry();
        UiObject2 crash = find("Trigger test crash");
        Assume.assumeTrue("Requires a release build with Sentry configured",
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
    public void playgroundsTabReturnsToWebPush() {
        openPlaygrounds();
        click("SMS");
        awaitLabel("Phone number");
        scrollToText("Playgrounds");
        click("Playgrounds");
        assertDefaultPlayground();
        capture("default-web-push-playground");
    }

    @Test
    public void homeShortcutOpensNotificationPlaygrounds() {
        UiObject2 shortcut = homeAdminShortcut();
        for (int attempt = 0; attempt < 12 && shortcut == null; attempt++) {
            UiObject2 content = device.findObjects(By.scrollable(true).pkg(packageName)).stream()
                .filter(node -> node.getVisibleBounds().height() > dp(100))
                .max(Comparator.comparingInt(node -> node.getVisibleBounds().height())).orElse(null);
            assertNotNull("Scrollable Home shortcuts", content);
            content.scroll(Direction.DOWN, .5f);
            shortcut = homeAdminShortcut();
        }
        assertNotNull("Home must contain a full-width Admin shortcut", shortcut);
        dismissDevelopmentWarning();
        waitFor("Clickable full-width Home Admin shortcut", () -> {
            UiObject2 currentShortcut = homeAdminShortcut();
            if (currentShortcut == null) {
                return false;
            }
            currentShortcut.click();
            return true;
        });
        assertDefaultPlayground();
        click("Playgrounds");
        assertDefaultPlayground();
        awaitLabel("Mobile Push");
        awaitLabel("Email");
        awaitLabel("SMS");
        capture("home-admin-playgrounds");
    }

    private UiObject2 homeAdminShortcut() {
        UiObject2 label = find("Admin");
        if (label == null) {
            return null;
        }
        UiObject2 control = actionable(label);
        return control.getVisibleBounds().width() > device.getDisplayWidth() * .8 ? control : null;
    }

    @Test
    public void playgroundTabsAllowDirectChannelSwitching() {
        openPlaygrounds();
        for (String channel : new String[] { "Mobile Push", "Web Push", "Email", "SMS" }) {
            click(channel);
            awaitLabel((channel.equals("Mobile Push") || channel.equals("Web Push")) ? "Title" : channel.equals("Email") ? "From" : "Phone number");
            // Switching channels redraws the tab nodes while its queue loads.
            // Re-query through the wait helper when accessibility nodes become stale.
            awaitLabel("Playgrounds");
            awaitLabel("Mobile Push");
            awaitLabel("Web Push");
            awaitLabel("Email");
            awaitLabel("SMS");
        }
        capture("playground-subtabs");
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
        openPlaygrounds();
        click(channel);
        awaitLabel(firstField);
        scrollToText("Queue message");
        waitFor("Queue is available", () -> button("Queue message").isEnabled());
        click("Queue message");
        showValidation("Complete all required fields.");
        assertTrue("An empty message is rejected", contains("Complete all required fields."));
        scrollToText("Refresh queue");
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
        openPlaygrounds();
        click("Web Push");
        awaitLabel("Title");
        enterText(0, title);
        enterText(1, "Test notification sent from the " + app + " mobile playground.");
        scrollToText("Queue message");
        waitFor("Queue message is ready", () -> button("Queue message").isEnabled());
        click("Queue message");
        waitFor("Message is accepted by the API", () -> contains("Message queued"));
        scrollToText("Recent messages");
        scrollToText(title);
        assertTrue("Queued notification appears in history", contains(title));
        capture("web-push-delivery-queued");
    }

    private void pushPlayground(String channel) {
        openPlaygrounds();
        click(channel);
        awaitLabel("Title");
        scrollToText("Queue message");
        waitFor("Queue message is ready", () -> button("Queue message").isEnabled());
        click("Queue message");
        showValidation("Title and message are required.");
        assertTrue("Empty messages cannot be queued", contains("Title and message are required."));
        scrollToText("Refresh queue");
        click("Refresh queue");
        waitFor("Queue refresh completes", () -> button("Refresh queue").isEnabled());
        scrollToText("Recent messages");
        assertTrue("Queue history is available", contains("Recent messages"));
        capture(channel.toLowerCase().replace(" ", "-") + "-playground");
    }
}
