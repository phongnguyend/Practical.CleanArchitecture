package com.classifiedads.contacts;

import android.app.Instrumentation;
import android.content.Intent;
import android.provider.ContactsContract.Contacts;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import static org.junit.Assert.*;

public final class ContactsProviderTest {
    private JSONArray load(ContactsActivity activity) throws Exception {
        JSONObject request = new JSONObject().put("action", "load");
        return new JSONObject(PhoneContacts.execute(activity, request.toString())).getJSONArray("items");
    }

    @Test
    public void directoryUsesNativeEditorsAndConfirmsDeletion() throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        Intent intent = new Intent(instrumentation.getTargetContext(), ContactsActivity.class);
        ContactsActivity activity = (ContactsActivity) instrumentation.startActivitySync(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        try {
            assertEquals(0, load(activity).length());
            PhoneContacts.execute(activity, new JSONObject().put("action", "create").toString());
            Intent insert = activity.requests.remove();
            assertEquals(Intent.ACTION_INSERT, insert.getAction());
            assertEquals(Contacts.CONTENT_TYPE, insert.getType());
            JSONArray items = load(activity);
            assertEquals(2, items.length());
            JSONObject person = items.getJSONObject(0);
            assertEquals("Sample Person", person.getString("name"));
            assertEquals("sample@example.test", person.getJSONArray("emails").getString(0));
            String number = person.getJSONArray("phones").getString(0);
            assertEquals("202-555-0142", number);
            PhoneContacts.execute(activity, new JSONObject().put("action", "call").put("value", number).toString());
            Intent dial = activity.requests.remove();
            assertEquals(Intent.ACTION_DIAL, dial.getAction());
            assertEquals("tel:202-555-0142", dial.getDataString());
            PhoneContacts.execute(activity, person.put("action", "edit").toString());
            assertEquals(Intent.ACTION_EDIT, activity.requests.remove().getAction());
            assertEquals("Updated Person", load(activity).getJSONObject(0).getString("name"));
            PhoneContacts.execute(activity, person.put("action", "delete").toString());
            JSONArray remaining = load(activity);
            assertEquals(1, remaining.length());
            assertEquals("Other Person", remaining.getJSONObject(0).getString("name"));
        } finally {
            instrumentation.runOnMainSync(activity::finish);
        }
    }
}
