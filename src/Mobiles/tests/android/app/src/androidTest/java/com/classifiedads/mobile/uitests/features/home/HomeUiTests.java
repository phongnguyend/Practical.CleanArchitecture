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
        assertTrue("Menu belongs in the footer", menu.top > device.getDisplayHeight() * .7);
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

    @Test
    public void footerOpensAdminAndReturnsHome() {
        click("Admin");
        awaitLabel("Playgrounds");
        click("Home");
        awaitLabel("Practical.CleanArchitecture");
        assertNull("Home closes Admin", find("Playgrounds"));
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
        awaitLabel("Sign out of this device?");
        awaitLabel("Confirm");
        awaitLabel("Cancel");
        capture("sign-out-confirmation");
        click("Cancel");
        waitFor("Cancelling sign-out returns to Home with the drawer closed", () ->
            find("Confirm") == null && find("Sign out of this device?") == null && find("Close menu") == null
                && find("Open menu") != null && contains("Welcome to Classified Ads"));
        restart();
        products();
    }

    @Test public void footerActionsAreAlignedAndBellOpensInbox() throws Exception {
        UiObject2 bell = button("Notifications");
        UiObject2 theme = findPattern("(?i)Theme.*");
        assertNotNull("Theme switcher is visible in the header", theme);
        Rect bellBounds = bell.getVisibleBounds();
        Rect themeBounds = actionable(theme).getVisibleBounds();
        assertTrue("Notifications belongs below the header", bellBounds.top > themeBounds.bottom);
        Rect previousAction = null;
        for (String label : new String[] {"Home", "Admin", "Notifications", "Open menu"}) {
            Rect action = button(label).getVisibleBounds();
            assertTrue(label + " has a usable touch target", action.height() >= dp(44) - 2 && action.width() >= dp(44) - 2);
            assertTrue(label + " is aligned with Notifications", Math.abs(action.centerY() - bellBounds.centerY()) < dp(8));
            if (previousAction != null) {
                // WebView rounds adjacent accessibility rectangles outwards in CSS pixels.
                assertTrue(label + " follows the previous action", action.left >= previousAction.right - dp(2));
            }
            previousAction = action;
        }
        UiObject2 badge = findPattern("[0-9]+ unread notifications");
        if (badge != null) {
            Rect badgeBounds = badge.getVisibleBounds();
            assertTrue("Unread badge stays within the bell's horizontal bounds",
                badgeBounds.left >= bellBounds.left && badgeBounds.right <= bellBounds.right);
            assertTrue("Unread badge does not overlap the theme switcher", badgeBounds.top > themeBounds.bottom);
        }
        capture("notification-badge-layout");
        click("Notifications");
        awaitLabel("Refresh inbox");
        assertNull("Notifications replaces the home screen", find("Practical.CleanArchitecture"));
        capture("footer-notifications");
        home();
    }

    private void restartFromBackground() throws Exception {
        // Let the app persist preferences through its normal pause lifecycle before force-stop.
        assertTrue("Home key accepted", device.pressHome());
        waitFor("App moves to the background", () -> {
            String foreground = device.getCurrentPackageName();
            return foreground != null && !foreground.equals(packageName);
        });
        restart();
    }

    @Test public void themeAndSessionSurviveRestart() throws Exception {
        try {
            theme("dark");
            assertBackground(true);
            restartFromBackground();
            assertBackground(true);
            theme("light");
            assertBackground(false);
            restartFromBackground();
            assertBackground(false);
        } finally {
            // Leave the normal system preference, even if the assertion fails.
            restart();
            theme("system");
        }
    }
}
