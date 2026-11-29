package com.classifiedads.mobile.uitests.features.configuration;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import org.junit.Test;
import org.junit.Assume;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import java.util.UUID;
import static org.junit.Assert.*;

public abstract class ConfigurationGroupsUiTests extends MobileUiTestSupport {
    protected ConfigurationGroupsUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    private void filter(String name) {
        enterText(0, name);
        waitFor("Search contains the requested group", () -> fieldText(0).equals(name));
        if (device.hasObject(By.pkg("com.google.android.inputmethod.latin"))) {
            device.pressBack();
        }
    }

    private void assertActionRow(String first, String second) {
        android.graphics.Rect left = button(first).getVisibleBounds();
        android.graphics.Rect right = button(second).getVisibleBounds();
        assertTrue("Actions share a row", Math.abs(left.top - right.top) <= dp(3));
        assertTrue("Actions have equal width", Math.abs(left.width() - right.width()) <= dp(3));
        assertTrue("Actions have a visible gap", right.left - left.right >= dp(10));
    }

    @Test public void configurationRequiresKey() {
        click("Configuration Groups");
        ready();
        filter("Default");
        click("View entries");
        awaitLabel("Back to groups");
        if (app.equals("capacitor")) {
            assertActionRow("Refresh", "Add new");
            assertActionRow("Export as Excel", "Import Excel");
        }
        click("Add new");
        awaitLabel("Save");
        click("Save");
        scrollToText("Key is required");
        click("Cancel");
    }

    @Test public void configurationGroupsCanBeManaged() throws Exception {
        Assume.assumeTrue("Enable with -IncludeCrud; creates a temporary empty group",
            "true".equals(InstrumentationRegistry.getArguments().getString("includeCrud")));
        String name = "UITest-group-" + UUID.randomUUID().toString().substring(0, 8);
        String current = name;
        boolean created = false;
        try {
            click("Configuration Groups");
            ready();
            if (app.equals("capacitor")) {
                assertActionRow("Refresh", "Add group");
            }
            click("Add group");
            String save = app.equals("capacitor") ? "Save group" : "Save";
            awaitLabel(save);
            enterText(0, name);
            click(save);
            waitFor("Group editor closes", () -> find(save) == null);
            created = true;
            filter(name);
            click("View entries");
            awaitLabel("Back to groups");
            awaitLabel("Configuration Entries (" + name + ")");
            capture("configuration-group-entries");
            click("Back to groups");
            ready();
            filter(name);
            click("Edit");
            awaitLabel(save);
            String renamed = name + "-renamed";
            enterText(0, renamed);
            click(save);
            waitFor("Renamed group editor closes", () -> find(save) == null);
            current = renamed;
            filter(current);
            assertNull("Groups open entries directly instead of a redundant detail action", find("View"));
            android.graphics.Rect primary = button("View entries").getVisibleBounds();
            android.graphics.Rect edit = button("Edit").getVisibleBounds();
            android.graphics.Rect delete = button("Delete").getVisibleBounds();
            assertTrue("View entries spans the card", primary.width() > edit.width());
            assertTrue("Edit and Delete share a row", Math.abs(edit.top - delete.top) <= dp(3));
            capture("configuration-groups");
        } finally {
            if (created) {
                if (find("Cancel") != null) {
                    click("Cancel");
                }
                if (find("Back to groups") != null) {
                    click("Back to groups");
                }
                ready();
                filter(current);
                click("Delete");
                String expected = current;
                waitFor("Confirmation identifies the test group", () -> contains(expected));
                click(app.equals("capacitor") ? "Delete group" : "Confirm");
                waitFor("Test group removed", () -> find("Delete") == null);
                if (app.equals("capacitor")) {
                    filter("");
                    awaitLabel("Default");
                    capture("configuration-groups-overview");
                }
            }
        }
    }
}
