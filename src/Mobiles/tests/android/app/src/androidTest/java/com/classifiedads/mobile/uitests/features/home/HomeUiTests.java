package com.classifiedads.mobile.uitests.features.home;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import android.graphics.Rect;
import androidx.test.uiautomator.UiObject2;
import org.junit.Test;
import static org.junit.Assert.*;

public abstract class HomeUiTests extends MobileUiTestSupport {
    protected HomeUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    @Test public void titleIdentifiesTheApp() {
        var title = findPattern("CLASSIFIED ADS \\([^)]+\\)");
        assertNotNull("Header identifies the mobile app", title);
        Rect bounds = title.getVisibleBounds();
        assertTrue("Title must be visible", bounds.width() > 0 && bounds.height() > 0);
        assertTrue("Title must fit on screen", bounds.left >= 0 && bounds.right <= device.getDisplayWidth());
        var theme = findPattern("(?i)Theme.*");
        assertNotNull("Theme control must have an accessible label", theme);
        Rect themeBounds = actionable(theme).getVisibleBounds();
        assertTrue("Theme control needs a 44dp touch target", themeBounds.width() >= dp(44) - 2);
        assertTrue("Theme control must remain compact", themeBounds.width() <= dp(56) + 2);
        assertTrue("App title must not overlap the theme control", bounds.right <= themeBounds.left);
        Rect menu = button("Open menu").getVisibleBounds();
        assertTrue("Menu precedes the title", menu.right <= bounds.left);
        assertTrue("Menu touch target", menu.width() >= dp(44) - 2 && menu.height() >= dp(44) - 2);
    }

    @Test public void drawerListsDestinationsAndDismissesWithoutNavigating() {
        assertNull("Home does not duplicate menu items", find("Products"));
        click("Open menu");
        awaitLabel("Close menu");
        String[] titles = {"Home", "Products", "Files", "Users", "Roles", "Configuration Groups", "Audit logs", "Admin"};
        Rect previous = null;
        for (String title : titles) {
            scrollToControl(title);
            // Android may expose the current destination as selected without a click action.
            UiObject2 item = find(title);
            while (item != null && !item.isClickable() && !item.isSelected()) {
                item = item.getParent();
            }
            assertNotNull(title + " must be a menu item", item);
            Rect bounds = item.getVisibleBounds();
            assertTrue(title + " is in a left drawer", bounds.left < dp(48) && bounds.right < device.getDisplayWidth());
            assertTrue(title + " has a usable touch target", bounds.height() >= dp(44) - 2);
            if (previous != null) {
                assertEquals("Menu items align", previous.left, bounds.left, dp(2));
            }
            previous = bounds;
        }
        capture("navigation-drawer");
        click("Close menu");
        waitFor("Drawer closes", () -> find("Close menu") == null);
        awaitLabel("Practical.CleanArchitecture");
    }

    @Test public void homeActionsHaveUsableTouchTargets() {
        Rect project = button("Practical.CleanArchitecture").getVisibleBounds();
        assertTrue("Project link must fill the welcome card", project.width() > device.getDisplayWidth() * .65);
        assertTrue("Project link touch target", project.height() >= dp(44) - 2);

        assertNull("Sign out belongs in the drawer", find("Sign out"));
    }

    @Test public void signOutCancellationPreservesSession() throws Exception {
        click("Open menu");
        awaitLabel("Close menu");
        awaitLabel("Sign out");
        Rect signOut = button("Sign out").getVisibleBounds();
        assertTrue("Sign out is pinned at the bottom", signOut.bottom > device.getDisplayHeight() * .8);
        assertTrue("Sign out has a usable touch target", signOut.height() >= dp(44) - 2);
        assertTrue("Sign out spans the drawer", signOut.width() > dp(200));
        capture("drawer-sign-out");
        click("Sign out");
        awaitLabel("Confirm");
        assertTrue("Sign-out confirmation explains the action", contains("Sign out"));
        click("Cancel");
        waitFor("Sign-out dialog closes", () -> find("Confirm") == null);
        restart();
        products();
    }

    @Test public void notificationBellPrecedesThemeAndOpensInbox() throws Exception {
        UiObject2 bell = button("Notifications");
        UiObject2 theme = findPattern("(?i)Theme.*");
        assertNotNull("Theme switcher is visible in the header", theme);
        Rect bellBounds = bell.getVisibleBounds();
        Rect themeBounds = actionable(theme).getVisibleBounds();
        assertTrue("Notification bell is before the theme switcher", bellBounds.right <= themeBounds.left);
        assertTrue("Header actions are on the same row", Math.abs(bellBounds.centerY() - themeBounds.centerY()) < dp(8));
        assertTrue("Notifications is a compact icon button", bellBounds.width() <= dp(64));
        assertTrue("Notification bell has a usable touch target", bellBounds.height() >= dp(40));
        UiObject2 badge = findPattern("[0-9]+ unread notifications");
        if (badge != null) {
            Rect badgeBounds = badge.getVisibleBounds();
            assertTrue("Unread badge stays within the bell's horizontal bounds",
                badgeBounds.left >= bellBounds.left && badgeBounds.right <= bellBounds.right);
            assertTrue("Unread badge does not overlap the theme switcher", badgeBounds.right <= themeBounds.left);
        }
        capture("notification-badge-layout");
        click("Notifications");
        awaitLabel("Notification inbox");
        assertNull("Notifications replaces the home screen", find("Practical.CleanArchitecture"));
        capture("header-notifications");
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
