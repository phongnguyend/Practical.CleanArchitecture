package com.classifiedads.mobile.uitests.features.home;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import android.graphics.Rect;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.Direction;
import androidx.test.uiautomator.UiObject2;
import org.junit.Test;
import static org.junit.Assert.*;

public abstract class HomeUiTests extends MobileUiTestSupport {
    protected HomeUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    @Test public void titleIdentifiesTheApp() {
        String framework;
        switch (app) {
            case "flutter":
                framework = "Flutter";
                break;
            case "kotlin":
                framework = "Kotlin";
                break;
            case "reactnative":
                framework = "React Native";
                break;
            case "maui":
                framework = ".NET MAUI";
                break;
            case "capacitor":
                framework = "Capacitor";
                break;
            default:
                throw new AssertionError("Unknown app: " + app);
        }
        String title = "CLASSIFIED ADS (" + framework + ")";
        awaitLabel(title);
        Rect bounds = find(title).getVisibleBounds();
        assertTrue("Title must be visible", bounds.width() > 0 && bounds.height() > 0);
        assertTrue("Title must fit on screen", bounds.left >= 0 && bounds.right <= device.getDisplayWidth());
        var theme = findPattern("(?i)Theme.*");
        assertNotNull("Theme control must have an accessible label", theme);
        Rect themeBounds = actionable(theme).getVisibleBounds();
        assertTrue("Theme control must remain compact", themeBounds.width() <= dp(56) + 2);
        assertTrue("App title must not overlap the theme control", bounds.right <= themeBounds.left);
        Rect homeTab = button("Home").getVisibleBounds();
        assertTrue("Navigation labels must not wrap vertically", homeTab.height() <= dp(56));
    }

    @Test public void homeActionsShareWidthHeightAndSpacing() {
        String[] titles = {"Products", "Files", "Users", "Roles", "Configuration Groups"};
        Rect previous = null;
        int width = 0;
        for (String title : titles) {
            Rect bounds = button(title).getVisibleBounds();
            assertTrue(title + " must be at least 44dp high", bounds.height() >= dp(44) - 2);
            assertTrue(title + " must fill the content width", bounds.width() > device.getDisplayWidth() * .8);
            if (previous != null) {
                assertEquals("Home button widths", width, bounds.width(), dp(2));
                assertTrue("Home buttons need a gap", bounds.top - previous.bottom >= dp(8));
            }
            width = bounds.width();
            previous = bounds;
        }
        Rect project = button("Practical.CleanArchitecture").getVisibleBounds();
        assertTrue("Project link must fill the welcome card", project.width() > width * .8);
        assertTrue("Project link touch target", project.height() >= dp(44) - 2);

        // Sign out follows the additional shortcuts and can be clipped by the viewport.
        // Measure it only after bringing the complete button into view.
        for (int attempt = 0; attempt < 5; attempt++) {
            UiObject2 signOut = find("Sign out");
            if (signOut != null && actionable(signOut).getVisibleBounds().height() >= dp(44) - 2) {
                break;
            }
            UiObject2 content = device.findObjects(By.pkg(packageName).scrollable(true)).stream()
                .max(java.util.Comparator.comparingInt(node -> node.getVisibleBounds().height())).orElse(null);
            assertNotNull("Home content can scroll to Sign out", content);
            content.scroll(Direction.DOWN, .5f);
            device.waitForIdle();
        }
        Rect signOut = button("Sign out").getVisibleBounds();
        assertTrue("Sign out must be at least 44dp high", signOut.height() >= dp(44) - 2);
        assertEquals("Sign out shares Home button widths", width, signOut.width(), dp(2));
    }

    @Test public void signOutCancellationPreservesSession() throws Exception {
        scrollToText("Sign out");
        click("Sign out");
        awaitLabel("Confirm");
        assertTrue("Sign-out confirmation explains the action", contains("Sign out"));
        click("Cancel");
        waitFor("Sign-out dialog closes", () -> find("Confirm") == null);
        restart();
        products();
    }

    @Test public void homeAuditAndNotificationShortcutsOpenTheirScreens() throws Exception {
        for (String title : new String[]{"Audit logs", "Notifications"}) {
            home();
            scrollToText(title);
            assertTrue(title + " shortcut fills the home content width",
                button(title).getVisibleBounds().width() > device.getDisplayWidth() * .8);
            capture("home-" + title.toLowerCase().replace(' ', '-') + "-shortcut");
            click(title);
            if (title.equals("Audit logs")) {
                ready();
                assertFalse("Audit logs load without an API error", contains("Request failed")
                    || contains("Session expired") || contains("Network error")
                    || contains("Error loading discovery document") || contains("Connection failure"));
            } else {
                waitFor("Notification hub connects", () -> findPattern("Connected(?: to NotificationHub)?") != null);
                assertNull("Notifications replaces the home screen", find("Practical.CleanArchitecture"));
            }
            capture("home-shortcut-" + title.toLowerCase().replace(' ', '-'));
        }
        home();
    }

    @Test public void themeAndSessionSurviveRestart() throws Exception {
        try {
            theme("dark");
            assertBackground(true);
            restart();
            assertBackground(true);
            theme("light");
            assertBackground(false);
            restart();
            assertBackground(false);
        } finally {
            // Leave the normal system preference, even if the assertion fails.
            restart();
            theme("system");
        }
    }
}
