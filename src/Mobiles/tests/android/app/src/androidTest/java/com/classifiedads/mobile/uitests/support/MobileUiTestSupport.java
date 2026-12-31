package com.classifiedads.mobile.uitests.support;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Rect;
import android.os.SystemClock;
import android.view.KeyEvent;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Direction;
import androidx.test.uiautomator.Configurator;
import org.junit.Before;
import org.junit.Rule;
import org.junit.rules.TestWatcher;
import org.junit.runner.Description;
import java.io.File;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.function.BooleanSupplier;
import java.util.regex.Pattern;
import static org.junit.Assert.*;

/** Runs outside the target app: no production test flags, credentials, or mocked API. */
public abstract class MobileUiTestSupport {
    protected final String app, packageName, activity;
    protected final long timeout = 60_000;
    protected UiDevice device;

    protected MobileUiTestSupport(String app, String packageName, String activity) {
        this.app = app;
        this.packageName = packageName;
        this.activity = activity;
    }

    @Rule public TestWatcher evidence = new TestWatcher() {
        @Override protected void failed(Throwable error, Description test) { capture(test.getMethodName() + "-failed"); }
        @Override protected void succeeded(Description test) { capture(test.getMethodName() + "-passed"); }
    };

    @Before public void openApp() throws Exception {
        // Live clocks prevent global idleness; scenario conditions provide the real waits.
        Configurator.getInstance().setWaitForIdleTimeout(500);
        device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        home();
    }

    protected void home() throws Exception {
        // Leaving a feature disposes its local form/search state in all apps.
        // Keep cold starts explicit in persistence tests instead of reloading Metro per case.
        if (packageName.equals(device.getCurrentPackageName()) && find("Open menu") != null
            && find("Close menu") == null && find("Save") == null && find("Confirm") == null && find("Back") == null) {
            if (find("Practical.CleanArchitecture") == null) {
                navigate("Home");
                waitFor("Home navigation completes", () -> find("Practical.CleanArchitecture") != null);
            }
        } else {
            restart();
        }
    }

    protected void restart() throws Exception {
        device.executeShellCommand("am force-stop " + packageName);
        waitFor("Previous app process stops", () -> {
            try { return device.executeShellCommand("pidof " + packageName).trim().isEmpty(); }
            catch (java.io.IOException error) { throw new AssertionError("Unable to inspect app process", error); }
        });
        String result = device.executeShellCommand("am start -W -n " + packageName + "/" + activity);
        assertFalse("Install " + app + " first: " + result, result.contains("Error"));
        waitFor("Signed-in home in " + app + ". Sign in once before running these tests; start Metro for React Native.",
            () -> {
                if ("true".equals(InstrumentationRegistry.getArguments().getString("includePushDelivery"))) {
                    UiObject2 allow = device.findObject(By.res(Pattern.compile(".*:id/permission_allow_button")));
                    if (allow != null && device.hasObject(By.textContains("notifications"))) {
                        allow.click();
                        try {
                            device.executeShellCommand("am start -n " + packageName + "/" + activity);
                        } catch (java.io.IOException error) {
                            throw new AssertionError("Unable to return to the app after notification permission", error);
                        }
                    }
                }
                return find("Practical.CleanArchitecture") != null;
            }, app.equals("reactnative") ? 120_000 : timeout);
    }

    protected void openRecordList(String section) {
        navigate(section);
        awaitLabel(section);
        ready();
        awaitRecordSearch();
    }

    protected void awaitRecordSearch() {
        waitFor("Visible record search field", () -> {
            if (find("Search records") != null) {
                return true;
            }
            // Some WebViews paint the placeholder but expose no label on an empty input.
            UiObject2 web = device.findObject(By.clazz("android.webkit.WebView").pkg(packageName));
            if (web == null) {
                return false;
            }
            List<UiObject2> inputs = web.findObjects(By.clazz("android.widget.EditText"));
            if (inputs.size() != 1) {
                return false;
            }
            UiObject2 input = inputs.get(0);
            return input.isEnabled() && !input.getVisibleBounds().isEmpty()
                && android.text.TextUtils.isEmpty(input.getText())
                && android.text.TextUtils.isEmpty(input.getContentDescription())
                && android.text.TextUtils.isEmpty(input.getHint());
        });
    }

    protected void submitEmptyEditor(String action, String message) {
        click(action);
        awaitLabel("Cancel");
        click("Save");
        // Scrolling here would hide a layout regression on small screens.
        waitFor(message + " must be visible above Cancel and Save without scrolling", () -> {
            UiObject2 error = find(message);
            UiObject2 cancel = find("Cancel");
            UiObject2 save = find("Save");
            if (error == null || cancel == null || save == null) {
                return false;
            }
            UiObject2 cancelButton = actionable(cancel);
            UiObject2 saveButton = actionable(save);
            return cancelButton.isEnabled() && saveButton.isEnabled()
                && error.getVisibleBounds().bottom <= Math.min(cancelButton.getVisibleBounds().top,
                    saveButton.getVisibleBounds().top);
        });
    }

    protected void cancelEmptyEditor(String action) {
        click("Cancel");
        waitFor("Cancel returns to the list without a discard prompt", () ->
            find("Save") == null && find("Confirm") == null && find(action) != null);
        ready();
    }

    protected void requiredField(String action, String message) {
        submitEmptyEditor(action, message);
        cancelEmptyEditor(action);
    }

    protected void scrollToPage(int page, String itemLabel) {
        String prefix = "Page " + page + " \u00b7 ";
        scrollToText(prefix);
        waitFor("Page " + page + " and the total " + itemLabel + " in one label", () ->
            findPattern(Pattern.quote(prefix) + "[0-9]+ " + Pattern.quote(itemLabel)) != null);
    }

    private boolean pagingButtonsVisible(int footerTop) {
        for (String label : new String[]{"Previous", "Next"}) {
            UiObject2 node = find(label);
            if (node == null) {
                return false;
            }
            Rect bounds = actionable(node).getVisibleBounds();
            if (bounds.height() < dp(48) - 2 || bounds.bottom > footerTop) {
                return false;
            }
        }
        return true;
    }

    protected void assertFirstPageControls(String itemLabel) {
        int footerTop = button("Open menu").getVisibleBounds().top;
        scrollToPage(1, itemLabel);
        scrollToControl("Next");
        // Accessibility scrolling can leave buttons partly covered by the footer.
        for (int attempt = 0; attempt < 5 && !pagingButtonsVisible(footerTop); attempt++) {
            UiObject2 content = device.findObjects(By.scrollable(true).pkg(packageName)).stream()
                .max(Comparator.comparingInt(node -> node.getVisibleBounds().height())).orElse(null);
            if (content == null) {
                break;
            }
            Rect bounds = content.getVisibleBounds();
            int margin = bounds.height() / 5;
            device.swipe(bounds.centerX(), bounds.bottom - margin, bounds.centerX(), bounds.top + margin, 30);
            device.waitForIdle();
            refreshAccessibility();
        }
        // Check the final layout with the navigation bars fully restored.
        waitFor("Footer returns to its original position", () -> {
            UiObject2 menu = find("Open menu");
            return menu != null && Math.abs(actionable(menu).getVisibleBounds().top - footerTop) <= dp(2);
        });
        // WebView accessibility bounds can lag behind the final scroll animation.
        waitFor("Pagination buttons are fully visible", () -> pagingButtonsVisible(footerTop));
        Rect previous = button("Previous").getVisibleBounds();
        Rect next = button("Next").getVisibleBounds();
        assertTrue("Pagination buttons have equal widths", Math.abs(previous.width() - next.width()) <= dp(2));
        assertTrue("Pagination buttons align vertically", Math.abs(previous.top - next.top) <= dp(2));
        assertTrue("Pagination buttons have a 12dp gap", next.left - previous.right >= dp(12) - 2);
        assertFalse("Previous is disabled on page one", button("Previous").isEnabled());
    }

    protected void navigate(String title) {
        if (title.equals("Home") || title.equals("Admin")) {
            click(title);
            return;
        }
        click("Open menu");
        awaitLabel("Close menu");
        scrollToControl(title);
        click(title);
        waitFor("Menu closes after selecting " + title, () -> find("Close menu") == null);
    }

    protected void products() {
        openRecordList("Products");
    }

    protected String fieldText(int index) {
        refreshAccessibility();
        UiObject2 field = fields().get(index);
        String value = field.getText();
        // Some native inputs expose their placeholder as text when empty.
        android.view.accessibility.AccessibilityNodeInfo root =
            InstrumentationRegistry.getInstrumentation().getUiAutomation().getRootInActiveWindow();
        if (root != null && value != null && !value.isEmpty()) {
            java.util.ArrayDeque<android.view.accessibility.AccessibilityNodeInfo> nodes = new java.util.ArrayDeque<>();
            nodes.add(root);
            while (!nodes.isEmpty()) {
                android.view.accessibility.AccessibilityNodeInfo node = nodes.removeFirst();
                android.graphics.Rect bounds = new android.graphics.Rect();
                node.getBoundsInScreen(bounds);
                boolean showingHint = node.isShowingHintText()
                    || (node.getHintText() != null && value.contentEquals(node.getHintText()));
                if (node.isEditable() && showingHint && bounds.equals(field.getVisibleBounds())) {
                    return "";
                }
                for (int childIndex = 0; childIndex < node.getChildCount(); childIndex++) {
                    android.view.accessibility.AccessibilityNodeInfo child = node.getChild(childIndex);
                    if (child != null) {
                        nodes.addLast(child);
                    }
                }
            }
        }
        return value == null ? "" : value;
    }
    protected List<UiObject2> fields() {
        refreshAccessibility();
        waitFor("Editable fields", () -> !device.findObjects(By.clazz("android.widget.EditText").pkg(packageName)).isEmpty());
        UiObject2 scope = find("Save");
        if (scope == null) {
            scope = find("Save group");
        }
        if (scope == null) {
            // Details dialogs can leave the underlying list filter in the tree.
            scope = find("Back");
        }
        List<UiObject2> result = new ArrayList<>();
        while (scope != null) {
            result = scope.findObjects(By.clazz("android.widget.EditText").pkg(packageName));
            if (!result.isEmpty()) {
                break;
            }
            scope = scope.getParent();
        }
        if (scope == null) {
            result = device.findObjects(By.clazz("android.widget.EditText").pkg(packageName));
        }
        result.removeIf(field -> field.getVisibleBounds().isEmpty());
        result.sort(Comparator.comparingInt(x -> x.getVisibleBounds().top));
        return result;
    }
    protected void ready() {
        waitFor("List request completes", () -> {
            UiObject2 refresh = find("Refresh");
            return refresh != null && actionable(refresh).isEnabled()
                && !device.hasObject(By.clazz("android.widget.ProgressBar"));
        });
    }
    protected void scrollToText(String text) {
        scrollTo(text, false);
    }
    protected void scrollToPageAction(String label) {
        scrollToControl(label);
        // WebView can expose a control's full bounds even when the footer covers it.
        int footerTop = button("Open menu").getVisibleBounds().top;
        if (button(label).getVisibleBounds().bottom > footerTop) {
            int x = device.getDisplayWidth() / 2;
            device.swipe(x, footerTop - dp(72), x, footerTop - dp(208), 30);
            refreshAccessibility();
        }
        waitFor(label + " clears the footer", () -> {
            UiObject2 target = find(label);
            return target != null && actionable(target).getVisibleBounds().bottom <= footerTop;
        });
    }
    protected void scrollToControl(String text) {
        scrollTo(text, true);
    }
    protected void assertFloatingCreate(String label) {
        var bounds = button(label).getVisibleBounds();
        int bottomGap = button("Open menu").getVisibleBounds().top - bounds.bottom;
        int rightGap = device.getDisplayWidth() - bounds.right;
        assertTrue(label + " needs a full touch target: " + bounds,
            bounds.height() >= dp(48) - 2 && bounds.width() >= dp(48) - 2);
        assertTrue(label + " should float above the footer: " + bounds,
            bottomGap >= dp(8) && bottomGap <= dp(32));
        assertTrue(label + " should float on the right: " + bounds,
            rightGap >= dp(8) && rightGap <= dp(32) && bounds.centerX() > device.getDisplayWidth() / 2);
    }

    protected void assertCompactAction(String label) {
        var bounds = button(label).getVisibleBounds();
        assertTrue(label + " needs a usable touch target: " + bounds,
            bounds.width() >= dp(44) - 2 && bounds.height() >= dp(44) - 2);
        assertTrue(label + " must be compact: " + bounds, bounds.width() <= dp(56) + 2);
        if (label.startsWith("Refresh")) {
            assertTrue(label + " belongs on the right", bounds.centerX() > device.getDisplayWidth() / 2);
        } else if (label.startsWith("Back")) {
            assertTrue(label + " belongs on the left", bounds.centerX() < device.getDisplayWidth() / 2);
        }
    }

    protected void scrollToHeader(String label) {
        scrollTo(label, true, Direction.UP);
    }

    private void scrollTo(String text, boolean exact) {
        scrollTo(text, exact, Direction.DOWN);
    }

    private void scrollTo(String text, boolean exact, Direction direction) {
        refreshAccessibility();
        dismissKeyboard();
        for (int attempt = 0; attempt < 30; attempt++) {
            if (exact ? find(text) != null : contains(text)) {
                return;
            }
            UiObject2 dialogControl = find("Save");
            UiObject2 root = dialogControl;
            if (root != null) {
                while (root.getParent() != null) {
                    root = root.getParent();
                }
            }
            List<UiObject2> candidates = root == null ? device.findObjects(By.pkg(packageName).scrollable(true))
                : root.findObjects(By.pkg(packageName).scrollable(true));
            UiObject2 scroller = candidates.stream()
                .max(Comparator.comparingInt(n -> n.getVisibleBounds().height())).orElse(null);
            if (scroller == null) {
                // Async updates can briefly remove scrolling while the new content renders.
                SystemClock.sleep(200);
                refreshAccessibility();
                continue;
            }
            // Keep gestures in the content's center, away from edge overlays
            // such as React Native's development warning banner.
            int verticalMargin = scroller.getVisibleBounds().height() / 5;
            scroller.setGestureMargins(dp(16), verticalMargin, dp(16), verticalMargin);
            // Compose can return false before its updated scroll semantics arrive.
            // Re-query the target after each gesture instead of treating that as the end.
            scroller.scroll(direction, .8f);
            SystemClock.sleep(200);
            refreshAccessibility();
        }
        waitFor("Visible content after scrolling: " + text, () -> exact ? find(text) != null : contains(text));
    }
    protected void dismissKeyboard() {
        // Back can close the app dialog while Android's floating handwriting
        // toolbar stays visible. Finish handwriting explicitly before navigating.
        UiObject2 done = device.findObject(By.pkg("com.google.android.inputmethod.latin").desc("Done"));
        if (done != null) {
            done.click();
            waitFor("Handwriting toolbar closes", () ->
                !device.hasObject(By.pkg("com.google.android.inputmethod.latin").desc("Done")));
            refreshAccessibility();
            return;
        }
        if (InstrumentationRegistry.getInstrumentation().getUiAutomation().getWindows().stream()
            .anyMatch(window -> window.getType() == android.view.accessibility.AccessibilityWindowInfo.TYPE_INPUT_METHOD)) {
            device.pressBack();
            waitFor("Keyboard closes before scrolling", () ->
                InstrumentationRegistry.getInstrumentation().getUiAutomation().getWindows().stream()
                    .noneMatch(window -> window.getType() == android.view.accessibility.AccessibilityWindowInfo.TYPE_INPUT_METHOD));
        }
    }
    protected void refreshAccessibility() {
        // Re-read bounds and newly exposed controls after a scroll/recomposition.
        if (android.os.Build.VERSION.SDK_INT >= 34) {
            InstrumentationRegistry.getInstrumentation().getUiAutomation().clearCache();
        }
    }
    protected void enterText(int index, String value) {
        UiObject2 field = fields().get(index);
        // Accessibility can set editable values without summoning the keyboard.
        // Back on a floating keyboard can navigate away from the current page.
        if (app.equals("flutter")) {
            field.click();
        }
        field.setText(value);
        if (app.equals("flutter")) {
            // Commit through the input connection as well as the accessibility value.
            device.pressKeyCode(KeyEvent.KEYCODE_SPACE);
            device.pressKeyCode(KeyEvent.KEYCODE_DEL);
        }
        device.waitForIdle();
        refreshAccessibility();
        dismissKeyboard();
    }
    protected void theme(String value) {
        UiObject2 theme = findPattern("(?i)Theme.*");
        if (theme == null) theme = find("Show menu");
        assertNotNull("Appearance menu must have an accessible label", theme);
        actionable(theme).click();
        waitFor("Appearance option " + value, () -> findPattern("(?i)" + value) != null);
        actionable(findPattern("(?i)" + value)).click();
        waitFor("Appearance menu closes", () -> findPattern("(?i)" + value) == null);
    }
    protected void assertBackground(boolean dark) {
        waitFor("Expected " + (dark ? "dark" : "light") + " background", () -> {
            File file = new File(directory(), "theme-probe.png");
            if (!device.takeScreenshot(file)) return false;
            Bitmap bitmap = BitmapFactory.decodeFile(file.getAbsolutePath());
            if (bitmap == null) return false;
            int pixel = bitmap.getPixel(dp(2), bitmap.getHeight() / 2);
            bitmap.recycle();
            float brightness = (Color.red(pixel) + Color.green(pixel) + Color.blue(pixel)) / 765f;
            return dark ? brightness < .25 : brightness > .7;
        });
    }
    protected UiObject2 actionable(UiObject2 node) {
        UiObject2 original = node;
        while (node != null) {
            // Disabled buttons can expose enabled child text without a click action.
            if (node.isClickable() || "android.widget.Button".equals(node.getClassName())) {
                return node;
            }
            node = node.getParent();
        }
        return original;
    }
    protected UiObject2 button(String label) { awaitLabel(label); return actionable(find(label)); }
    protected void dismissDevelopmentWarning() {
        if (app.equals("reactnative")) {
            UiObject2 warning = device.findObject(By.pkg(packageName).descContains("Open debugger to view warnings."));
            if (warning != null) {
                UiObject2 dismiss = warning.findObject(By.clickable(true));
                assertNotNull("Development warning banner dismiss control", dismiss);
                capture("development-warning-banner");
                dismiss.click();
                waitFor("Development warning banner closes", () ->
                    !device.hasObject(By.pkg(packageName).descContains("Open debugger to view warnings.")));
            }
        }
    }
    protected UiObject2 notificationsMenuButton() {
        UiObject2 footer = find("Open menu");
        if (footer == null) {
            return null;
        }
        int footerTop = actionable(footer).getVisibleBounds().top;
        return visibleMatches("Notifications").stream()
            .map(this::actionable)
            .filter(node -> node.isClickable() && node.getVisibleBounds().bottom <= footerTop)
            .findFirst().orElse(null);
    }

    protected void openNotificationsMenu() {
        waitFor("Notifications button in Playgrounds", () -> {
            UiObject2 target = notificationsMenuButton();
            if (target == null) {
                return false;
            }
            target.click();
            return true;
        });
        awaitLabel("Back to Playgrounds");
        awaitLabel("Web Push");
    }

    protected void click(String label) {
        dismissDevelopmentWarning();
        waitFor("Clickable control: " + label, () -> {
            UiObject2 target = find(label);
            if (target == null) {
                return false;
            }
            actionable(target).click();
            return true;
        });
    }
    protected void awaitLabel(String label) { waitFor("Visible control: " + label, () -> find(label) != null); }
    protected UiObject2 find(String text) {
        String expression = Pattern.quote(text);
        if (text.equals("Notifications")) {
            // Android merges the Flutter accessibility hint into the button label.
            expression += "(?:, [0-9]+ unread notifications)?";
        }
        // Some accessibility trees retain the footer underneath the open drawer.
        if ((text.equals("Home") || text.equals("Admin")) && find("Close menu") != null) {
            return findPattern(expression, true);
        }
        return findPattern(expression);
    }
    protected UiObject2 findPattern(String expression) {
        return findPattern(expression, false);
    }
    protected List<UiObject2> visibleMatches(String expression) {
        Pattern pattern = Pattern.compile(expression);
        List<UiObject2> nodes = new ArrayList<>(device.findObjects(By.text(pattern).pkg(packageName)));
        nodes.addAll(device.findObjects(By.desc(pattern).pkg(packageName)));
        nodes.addAll(device.findObjects(By.hint(pattern).pkg(packageName)));
        nodes.removeIf(node -> node.getVisibleBounds().isEmpty());
        return nodes;
    }
    private UiObject2 findPattern(String expression, boolean inDrawer) {
        List<UiObject2> nodes = visibleMatches(expression);
        if (inDrawer) {
            UiObject2 signOut = find("Sign out");
            if (signOut != null) {
                int bottom = actionable(signOut).getVisibleBounds().top;
                nodes.removeIf(node -> node.getVisibleBounds().bottom > bottom);
            }
        }
        return nodes.stream().max(Comparator.comparingInt(n -> n.getVisibleBounds().bottom)).orElse(null);
    }
    protected boolean contains(String text) {
        return device.hasObject(By.textContains(text).pkg(packageName))
            || device.hasObject(By.descContains(text).pkg(packageName))
            || device.hasObject(By.hintContains(text).pkg(packageName));
    }
    protected int dp(int value) {
        return Math.round(value * InstrumentationRegistry.getInstrumentation().getTargetContext().getResources().getDisplayMetrics().density);
    }
    protected void waitFor(String message, BooleanSupplier condition) {
        waitFor(message, condition, timeout);
    }
    private void waitFor(String message, BooleanSupplier condition, long timeoutMillis) {
        long end = SystemClock.uptimeMillis() + timeoutMillis;
        do {
            try { if (condition.getAsBoolean()) return; }
            catch (androidx.test.uiautomator.StaleObjectException ignored) { /* Re-query after recomposition. */ }
            SystemClock.sleep(200);
        } while (SystemClock.uptimeMillis() < end);
        fail(app + ": " + message);
    }
    protected File directory() {
        File root = InstrumentationRegistry.getInstrumentation().getTargetContext().getExternalFilesDir("ui-results");
        File result = new File(root, app);
        result.mkdirs();
        return result;
    }
    protected void capture(String name) {
        if (device == null) return;
        try {
            device.takeScreenshot(new File(directory(), name + ".png"));
            device.dumpWindowHierarchy(new File(directory(), name + ".xml"));
            // Gradle removes the test APK after a run, including its external files.
            String runId = InstrumentationRegistry.getArguments().getString("runId", "manual");
            if (!runId.matches("[A-Za-z0-9-]+")) throw new IllegalArgumentException("Invalid runId");
            String destination = "/data/local/tmp/classifiedads-ui-results/" + runId + "/" + app;
            device.executeShellCommand("mkdir -p " + destination);
            device.executeShellCommand("cp " + directory().getAbsolutePath() + "/" + name + ".png " + destination + "/");
            device.executeShellCommand("cp " + directory().getAbsolutePath() + "/" + name + ".xml " + destination + "/");
        } catch (Exception ignored) { /* Do not replace the actual test failure with an artifact error. */ }
    }
}
