package com.classifiedads.contacts;

import android.app.Instrumentation;
import android.content.Intent;
import android.provider.ContactsContract.Contacts;
import android.view.View;
import android.widget.EditText;
import android.widget.TextView;
import androidx.test.filters.SdkSuppress;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import java.util.ArrayList;
import java.util.regex.Pattern;
import org.junit.Test;
import static org.junit.Assert.*;

@SdkSuppress(minSdkVersion = 29)
public final class ContactsProviderTest {
    private final Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
    private final UiDevice device = UiDevice.getInstance(instrumentation);

    private UiObject2 item(String label) {
        UiObject2 result = device.wait(Until.findObject(By.text(Pattern.compile(Pattern.quote(label), Pattern.CASE_INSENSITIVE))), 5000);
        if (result == null) {
            StringBuilder labels = new StringBuilder();
            for (UiObject2 node : device.findObjects(By.pkg("com.classifiedads.mobile.uitests").text(Pattern.compile(".+")))) {
                labels.append(node.getText()).append(" / ");
            }
            fail("Expected " + label + " in fixture " + labels);
        }
        return result;
    }

    private void checkFilterIcons(ContactsActivity activity, String selected) {
        instrumentation.runOnMainSync(() -> {
            View root = activity.getWindow().getDecorView();
            for (String label : new String[]{"All", "Phone", "Email"}) {
                ArrayList<View> matches = new ArrayList<>();
                root.findViewsWithText(matches, label, View.FIND_VIEWS_WITH_TEXT);
                TextView tab = (TextView) matches.stream()
                        .filter(view -> view instanceof TextView && label.contentEquals(((TextView) view).getText()))
                        .findFirst().orElseThrow(AssertionError::new);
                assertNotNull(label, tab.getCompoundDrawablesRelative()[0]);
                assertEquals(label, label.equals(selected), tab.isSelected());
                assertEquals(label, tab.getCurrentTextColor(), tab.getCompoundDrawableTintList().getDefaultColor());
                assertEquals(label, 0, tab.getLayout().getEllipsisCount(0));
            }
        });
    }

    @Test
    public void directoryUsesNativeEditorsAndConfirmsDeletion() {
        Intent intent = new Intent(instrumentation.getTargetContext(), ContactsActivity.class);
        ContactsActivity activity = (ContactsActivity) instrumentation.startActivitySync(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        try {
            item("No contacts yet.");
            checkFilterIcons(activity, "All");
            item("Add contact").click();
            instrumentation.waitForIdleSync();
            assertNotNull("The device editor was requested", activity.lastIntent);
            item("Sample Person");
            assertEquals(Intent.ACTION_INSERT, activity.lastIntent.getAction());
            assertEquals(Contacts.CONTENT_TYPE, activity.lastIntent.getType());
            item("Phone").click();
            item("1 contact");
            checkFilterIcons(activity, "Phone");
            item("Email").click();
            item("2 contacts");
            checkFilterIcons(activity, "Email");
            UiObject2 search = device.findObject(By.clazz(EditText.class));
            search.setText("2025550142");
            item("1 contact");
            search.setText("missing");
            item("No matching contacts.");
            search.setText("sample@example");
            item("Sample Person").click();
            item("Message  202-555-0142");
            item("Email  sample@example.test");
            item("Call  202-555-0142").click();
            instrumentation.waitForIdleSync();
            assertEquals(Intent.ACTION_DIAL, activity.lastIntent.getAction());
            item("Sample Person").click();
            item("Edit contact").click();
            item("Updated Person").click();
            item("Delete contact").click();
            item("Cancel").click();
            item("Updated Person").click();
            item("Delete contact").click();
            item("Delete").click();
            item("No matching contacts.");
            search.setText("");
            item("Other Person");
            item("1 contact");
        } finally {
            instrumentation.runOnMainSync(activity::finish);
        }
    }
}
