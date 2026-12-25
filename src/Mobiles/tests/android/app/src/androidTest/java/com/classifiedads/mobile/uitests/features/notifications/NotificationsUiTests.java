package com.classifiedads.mobile.uitests.features.notifications;

import androidx.test.uiautomator.By;
import androidx.test.uiautomator.Direction;
import androidx.test.uiautomator.UiObject2;
import androidx.test.platform.app.InstrumentationRegistry;
import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import org.junit.Assume;
import org.junit.Test;
import static org.junit.Assert.*;

public abstract class NotificationsUiTests extends MobileUiTestSupport {
    protected NotificationsUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    private void openNotifications() {
        click("Notifications");
        awaitLabel("Refresh inbox");
    }

    @Test
    public void playgroundMessageAppearsInNotificationInbox() {
        openNotificationPlaygrounds();
        click("Mobile Push");
        awaitLabel("Title");
        scrollToPageAction("Queue message");
        waitFor("Mobile Push queue is ready", () -> button("Queue message").isEnabled());
        Assume.assumeTrue("Use the Fake provider or explicitly enable live push delivery",
            contains("Fake") || "true".equals(InstrumentationRegistry.getArguments().getString("includePushDelivery")));
        String title = "Inbox UI " + app + " " + System.currentTimeMillis();
        scrollToText("Title");
        enterText(0, title);
        enterText(1, "Independent inbox message verification.");
        scrollToPageAction("Queue message");
        click("Queue message");
        waitFor("The playground creates the message", () -> contains("Message queued"));
        openNotifications();
        scrollToHeader("Refresh inbox");
        waitFor("Inbox is ready", () -> button("Refresh inbox").isEnabled());
        click("Refresh inbox");
        scrollToText(title);
        assertTrue("Push playground messages are available in the shared inbox", contains(title));
        scrollToText("Mark as read");
        click("Mark as read");
        scrollToHeader("Refresh inbox");
        waitFor("Read status has been refreshed", () -> button("Refresh inbox").isEnabled());
        scrollToText(title);
        waitFor("The newest inbox message is marked read", () -> {
            Pattern status = Pattern.compile("(?s).* / (Unread|Read).*");
            UiObject2 first = java.util.stream.Stream.concat(
                    device.findObjects(By.text(status).pkg(packageName)).stream(),
                    device.findObjects(By.desc(status).pkg(packageName)).stream())
                .min(Comparator.comparingInt(node -> node.getVisibleBounds().top)).orElse(null);
            return first != null && contains(title)
                && (String.valueOf(first.getText()).contains(" / Read")
                    || String.valueOf(first.getContentDescription()).contains(" / Read"));
        });
        assertFalse("Marking read does not navigate to another feature", contains("Recent messages"));
        capture("notification-inbox-read");
    }

    @Test
    public void mobilePushReachesAndroidNotificationTray() throws Exception {
        Assume.assumeTrue("Enable with -IncludePushDelivery; sends to the signed-in user's mobile devices",
            "true".equals(InstrumentationRegistry.getArguments().getString("includePushDelivery")));
        openNotifications();
        assertFalse("Install a Firebase push-enabled build before running live delivery tests",
            contains("Push notifications are not configured for this build."));
        scrollToText("Enable notifications");
        waitFor("Inbox loading completes and push registration is available",
            () -> button("Enable notifications").isEnabled());
        click("Enable notifications");
        waitFor("Notification permission and device registration complete", () -> {
            UiObject2 allow = device.findObject(By.res(Pattern.compile(".*:id/permission_allow_button")));
            if (allow != null) {
                allow.click();
                try {
                    device.executeShellCommand("am start -n " + packageName + "/" + activity);
                } catch (java.io.IOException error) {
                    throw new AssertionError("Unable to return to the app after notification permission", error);
                }
                return false;
            }
            if (!notificationPermissionGranted()) {
                return false;
            }
            UiObject2 enable = find("Enable notifications");
            return packageName.equals(device.getCurrentPackageName()) && enable != null && actionable(enable).isEnabled();
        });
        capture("mobile-push-registration");
        assertFalse("Device registration must succeed before queuing a live notification",
            contains("Notification request failed") || contains("Push notifications are not configured")
                || contains("Allow notifications in device settings") || contains("Request failed")
                || contains("API disabled"));
        openNotificationPlaygrounds();
        click("Mobile Push");
        awaitLabel("Title");
        String title = "FCM UI " + app + " " + InstrumentationRegistry.getArguments().getString("runId", "manual");
        enterText(0, title);
        enterText(1, "Live Android delivery verification for " + app + ".");
        scrollToPageAction("Queue message");
        waitFor("Mobile Push queue is ready", () -> button("Queue message").isEnabled());
        Set<String> previous = notificationRecords();
        click("Queue message");
        // Android displays FCM notification payloads while the receiving app is in the background.
        device.pressHome();
        waitFor("A new FCM notification from " + packageName + " reaches Android", () -> {
            Set<String> current = notificationRecords();
            current.removeAll(previous);
            return !current.isEmpty();
        });
        device.openNotification();
        capture("mobile-push-android-delivery");
        device.executeShellCommand("cmd statusbar collapse");
        device.executeShellCommand("am start -n " + packageName + "/" + activity);
        waitFor("Receiving app returns to the foreground", () -> packageName.equals(device.getCurrentPackageName()));
        scrollToText("Recent messages");
        scrollToText(title);
        assertTrue("The delivered message is present in the queue history", contains(title));
    }

    private boolean notificationPermissionGranted() {
        if (android.os.Build.VERSION.SDK_INT < 33) {
            return true;
        }
        try {
            return device.executeShellCommand("dumpsys package " + packageName)
                .contains("android.permission.POST_NOTIFICATIONS: granted=true");
        } catch (java.io.IOException error) {
            throw new AssertionError("Unable to inspect notification permission", error);
        }
    }

    private Set<String> notificationRecords() {
        try {
            Set<String> records = new HashSet<>();
            for (String line : device.executeShellCommand("dumpsys notification").split("\\r?\\n")) {
                if (line.contains("NotificationRecord(") && line.contains("pkg=" + packageName + " ")) {
                    records.add(line.trim());
                }
            }
            return records;
        } catch (java.io.IOException error) {
            throw new AssertionError("Unable to inspect Android notification delivery", error);
        }
    }

    private void openNotificationPlaygrounds() {
        navigate("Admin");
        click("Playgrounds");
        awaitLabel("Back to Admin");
        openNotificationsMenu();
        awaitLabel("Mobile Push");
    }

    @Test public void disabledPushExplainsConfigurationWithoutRequestingPermission() {
        openNotifications();
        Assume.assumeTrue("This case verifies credential-free builds", find("Push notifications are not configured for this build.") != null);
        scrollToText("Enable notifications");
        assertFalse("Enable stays disabled without Firebase configuration", button("Enable notifications").isEnabled());
        scrollToText("Disable notifications");
        assertFalse("Disable stays disabled without Firebase configuration", button("Disable notifications").isEnabled());
        assertEquals("No OS permission dialog was opened", packageName, device.getCurrentPackageName());
        capture("push-disabled");
    }

    @Test public void inboxRefreshRemainsAvailableWithoutLiveDelivery() {
        openNotifications();
        scrollToHeader("Refresh inbox");
        waitFor("Refresh inbox is ready", () -> button("Refresh inbox").isEnabled());
        click("Refresh inbox");
        waitFor("Inbox refresh completes", () -> find("Refresh inbox") != null
            && button("Refresh inbox").isEnabled()
            && !device.hasObject(By.clazz("android.widget.ProgressBar")));
        scrollToText("Page 1");
        assertFalse("Inbox loaded successfully", contains("Unable to load notifications") || contains("Notification request failed") || contains("Request failed"));
        scrollToText("Previous");
        assertFalse("Previous is disabled on page one", button("Previous").isEnabled());
        scrollToText("Next");
        if (button("Previous").getVisibleBounds().height() < dp(40) || button("Next").getVisibleBounds().height() < dp(40)) {
            UiObject2 content = device.findObjects(By.scrollable(true).pkg(packageName)).stream()
                .filter(node -> node.getVisibleBounds().height() > node.getVisibleBounds().width())
                .max(Comparator.comparingInt(node -> node.getVisibleBounds().height())).orElse(null);
            assertNotNull("Scrollable notification inbox", content);
            content.scroll(Direction.DOWN, .5f);
        }
        assertTrue("Previous is fully visible", button("Previous").getVisibleBounds().height() >= dp(40));
        assertTrue("Next is fully visible", button("Next").getVisibleBounds().height() >= dp(40));
        android.graphics.Rect previousBounds = button("Previous").getVisibleBounds();
        android.graphics.Rect nextBounds = button("Next").getVisibleBounds();
        assertTrue("Paging buttons share the same row", Math.abs(previousBounds.top - nextBounds.top) <= dp(2));
        assertTrue("Paging buttons have equal widths", Math.abs(previousBounds.width() - nextBounds.width()) <= dp(2));
        assertTrue("Paging buttons have at least 12dp spacing", nextBounds.left - previousBounds.right >= dp(12) - 1);
        assertNull("The saved inbox has no local clear action", find("Clear notifications"));
        assertFalse("No second history underneath the inbox", contains("Live messages appear here"));
        assertFalse("Only the saved inbox reports an empty state", contains("No notifications yet"));
        capture("notification-inbox");
    }
}
