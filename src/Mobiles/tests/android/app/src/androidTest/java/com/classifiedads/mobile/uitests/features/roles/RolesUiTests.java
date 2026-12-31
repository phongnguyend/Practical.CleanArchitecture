package com.classifiedads.mobile.uitests.features.roles;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import org.junit.Test;
import org.junit.Assume;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiObject2;
import java.util.UUID;
import java.util.regex.Pattern;
import static org.junit.Assert.*;

public abstract class RolesUiTests extends MobileUiTestSupport {
    protected RolesUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    @Test public void roleRequiresName() {
        openRecordList("Roles");
        requiredField("Add new", "Name is required.");
    }

    private void openList(String section, String name) throws Exception {
        home();
        navigate(section);
        ready();
        enterText(0, name);
        dismissKeyboard();
        waitFor("Fixture list is filtered", () -> contains("No records found") || recordVisible(name));
    }

    private UiObject2 recordLabel(String name) {
        Pattern pattern = Pattern.compile("(?s)" + Pattern.quote(name) + "(?:@example\\.invalid)?(?:\\n.*)?");
        return java.util.stream.Stream.concat(
                device.findObjects(By.text(pattern).pkg(packageName)).stream(),
                device.findObjects(By.desc(pattern).pkg(packageName)).stream())
            .filter(node -> !node.getClassName().equals("android.widget.EditText"))
            .filter(node -> !node.getVisibleBounds().isEmpty())
            .max(java.util.Comparator.comparingInt(node -> node.getVisibleBounds().bottom))
            .orElse(null);
    }

    private boolean recordVisible(String name) {
        return recordLabel(name) != null;
    }

    private void recordAction(String name, String action) {
        scrollToControl(action);
        UiObject2 scope = recordLabel(name);
        while (scope != null) {
            UiObject2 control = scope.findObject(By.text(action));
            if (control == null) {
                control = scope.findObject(By.desc(action));
            }
            if (control != null) {
                actionable(control).click();
                return;
            }
            scope = scope.getParent();
        }
        fail("No " + action + " action found for fixture " + name);
    }

    private void details(String name) {
        recordAction(name, "View");
        // The footer can be below the viewport on a full detail page.
        // Callers scroll to and verify the membership section itself.
    }

    private void removeFixture(String section, String name) throws Exception {
        restart();
        openList(section, name);
        if (contains("No records found")) {
            return;
        }
        assertTrue("Only remove the uniquely named test fixture", recordVisible(name));
        recordAction(name, "Delete");
        waitFor("Delete confirmation names the fixture", () ->
            contains("Delete " + name + "? This cannot be undone.") && find("Confirm") != null);
        click("Confirm");
        waitFor("Deletion completes", () -> find("Confirm") == null && !recordVisible(name));
        // Some clients reset their search after deleting a record.
        openList(section, name);
        waitFor("Fixture removed", () -> contains("No records found"));
    }

    private void enterRoleName(String name) {
        enterText(0, name);
        // Opening the keyboard can replace the input connection during the first edit.
        if (!name.equals(fields().get(0).getText())) {
            enterText(0, name);
        }
        assertEquals("Role name before saving", name, fields().get(0).getText());
    }

    private void togglePermission(String label) {
        scrollToControl(label);
        // Android can expose both a label and its switch or checkbox as separate nodes.
        if (find("Open menu") != null) {
            scrollToPageAction(label);
        }
        Pattern control = Pattern.compile("android.widget.(CheckBox|Switch)");
        UiObject2 option = device.findObject(By.pkg(packageName).clazz(control).text(label));
        if (option == null) {
            option = device.findObject(By.pkg(packageName).clazz(control).desc(label));
        }
        if (option != null) {
            option.click();
        } else {
            click(label);
        }
    }

    @Test
    public void rolePermissionsCanBeGrantedAndRemoved() throws Exception {
        Assume.assumeTrue("Enable with -IncludeCrud; creates a temporary role",
            "true".equals(InstrumentationRegistry.getArguments().getString("includeCrud")));
        String role = "UITest-permissions-" + UUID.randomUUID().toString().substring(0, 8);
        navigate("Roles");
        ready();
        click("Add new");
        awaitLabel("Save");
        enterRoleName(role);
        try {
            click("Save");
            waitFor("Role created", () -> find("Save") == null);
            for (int count : new int[] { 1, 0 }) {
                openList("Roles", role);
                details(role);
                scrollToControl("Manage permissions");
                click("Manage permissions");
                waitFor("Permission catalog loaded", () -> find("Reload permissions") != null);
                togglePermission("Update product");
                scrollToText(count + " selected");
                scrollToText("Save permissions");
                click("Save permissions");
                scrollToText("Permissions saved.");
                restart();
            }
        } catch (AssertionError error) {
            capture("permission-editor");
            throw error;
        } finally {
            removeFixture("Roles", role);
        }
    }

    @Test public void roleMembershipCanBeAssignedViewedAndRemoved() throws Exception {
        Assume.assumeTrue("Enable with -IncludeCrud; creates a temporary user and role",
            "true".equals(InstrumentationRegistry.getArguments().getString("includeCrud")));
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String user = "UITest-member-" + suffix;
        String role = "UITest-role-" + suffix;
        boolean userMayExist = false;
        boolean roleMayExist = false;
        try {
            navigate("Users");
            ready();
            click("Add new");
            awaitLabel("Save");
            enterText(0, user);
            enterText(1, user + "@example.invalid");
            userMayExist = true;
            scrollToText("Save");
            click("Save");
            waitFor("User created", () -> find("Save") == null);
            home();
            navigate("Roles");
            ready();
            click("Add new");
            awaitLabel("Save");
            enterRoleName(role);
            roleMayExist = true;
            click("Save");
            waitFor("Role created", () -> find("Save") == null);
            openList("Roles", role);
            details(role);
            scrollToText("Role users");
            scrollToText("Search users");
            waitFor("Membership is loaded", () -> find("Refresh users") != null && button("Refresh users").isEnabled());
            scrollToText("Search users");
            enterText(fields().size() - 1, user);
            dismissKeyboard();
            scrollToText("Select " + user);
            click("Select " + user);
            scrollToText("Assign user");
            click("Assign user");
            scrollToText("Remove " + user + " from role");
            awaitLabel("Remove " + user + " from role");
            capture("role-user-assigned");
            restart();
            openList("Users", user);
            details(user);
            scrollToText("Assigned roles");
            scrollToText(role);
            assertTrue("User details show the assigned role", contains(role));
            capture("user-assigned-roles");
            restart();
            openList("Roles", role);
            details(role);
            scrollToText("Remove " + user + " from role");
            click("Remove " + user + " from role");
            awaitLabel("Cancel");
            click("Cancel");
            awaitLabel("Remove " + user + " from role");
            click("Remove " + user + " from role");
            click("Confirm");
            scrollToText("No users assigned.");
            restart();
            openList("Users", user);
            details(user);
            scrollToText("No roles assigned.");
            capture("user-role-removed");
        } catch (Exception | AssertionError failure) {
            android.util.Log.e("RoleMembership", "Membership scenario failed before cleanup", failure);
            capture("membership-failure-before-cleanup");
            throw failure;
        } finally {
            try {
                if (roleMayExist) {
                    removeFixture("Roles", role);
                }
            } finally {
                if (userMayExist) {
                    removeFixture("Users", user);
                }
            }
        }
    }
}
