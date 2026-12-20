package com.classifiedads.contacts;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract.CommonDataKinds.Email;
import android.provider.ContactsContract.CommonDataKinds.Organization;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.ContactsContract.Contacts;
import android.provider.ContactsContract.Data;
import android.provider.Settings;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public final class PhoneContacts {
    public static String execute(Activity activity, String request) throws Exception {
        JSONObject args = new JSONObject(request);
        String action = args.getString("action");
        String read = Manifest.permission.READ_CONTACTS;
        String write = Manifest.permission.WRITE_CONTACTS;
        if ("allow".equals(action)) {
            activity.runOnUiThread(() -> activity.requestPermissions(new String[]{read}, 4851));
            return "{}";
        }
        if ("settings".equals(action)) {
            activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + activity.getPackageName())));
            return "{}";
        }
        if (activity.checkSelfPermission(read) != PackageManager.PERMISSION_GRANTED) {
            return new JSONObject().put("allowed", false).toString();
        }
        ContentResolver resolver = activity.getContentResolver();
        if ("load".equals(action)) {
            JSONArray items = new JSONArray();
            for (Person person : readContacts(resolver)) {
                if (person.uri != null) {
                    items.put(new JSONObject().put("id", person.uri.toString()).put("name", person.name)
                            .put("company", person.company).put("phones", new JSONArray(person.phones))
                            .put("emails", new JSONArray(person.emails)));
                }
            }
            return new JSONObject().put("allowed", true).put("items", items).toString();
        }
        Intent intent;
        if ("create".equals(action)) {
            intent = new Intent(Intent.ACTION_INSERT).setType(Contacts.CONTENT_TYPE);
        } else if ("call".equals(action) || "message".equals(action) || "email".equals(action)) {
            boolean call = "call".equals(action);
            String scheme = call ? "tel" : "message".equals(action) ? "smsto" : "mailto";
            intent = new Intent(call ? Intent.ACTION_DIAL : Intent.ACTION_SENDTO,
                    Uri.fromParts(scheme, args.getString("value"), null));
        } else {
            Uri uri = Uri.parse(args.getString("id"));
            if (!uri.toString().startsWith(Contacts.CONTENT_LOOKUP_URI + "/") || uri.getPathSegments().size() != 4
                    || uri.getQuery() != null || uri.getFragment() != null) {
                throw new IllegalArgumentException();
            }
            if ("delete".equals(action)) {
                if (activity.checkSelfPermission(write) != PackageManager.PERMISSION_GRANTED) {
                    activity.runOnUiThread(() -> {
                        activity.requestPermissions(new String[]{write}, 4852);
                        Toast.makeText(activity, "Allow write access, then choose Delete again.",
                                Toast.LENGTH_LONG).show();
                    });
                    return "{}";
                }
                if (resolver.delete(uri, null, null) != 1) {
                    throw new IllegalStateException();
                }
                return "{}";
            }
            if ("edit".equals(action)) {
                intent = new Intent(Intent.ACTION_EDIT).setDataAndType(uri, Contacts.CONTENT_ITEM_TYPE);
            } else if ("view".equals(action)) {
                intent = new Intent(Intent.ACTION_VIEW, uri);
            } else {
                throw new IllegalArgumentException();
            }
        }
        activity.startActivity(intent.putExtra("finishActivityOnSaveCompleted", true));
        return "{}";
    }

    private static List<Person> readContacts(ContentResolver resolver) {
        LinkedHashMap<Long, Person> all = new LinkedHashMap<>();
        String[] columns = {Contacts._ID, Contacts.LOOKUP_KEY, Contacts.DISPLAY_NAME_PRIMARY};
        try (Cursor cursor = resolver.query(Contacts.CONTENT_URI, columns, null, null, Contacts.SORT_KEY_PRIMARY)) {
            if (cursor == null) {
                throw new IllegalStateException();
            }
            while (cursor.moveToNext()) {
                long id = cursor.getLong(0);
                all.put(id, new Person(Contacts.getLookupUri(id, cursor.getString(1)), cursor.getString(2)));
            }
        }
        String[] fields = {Data.CONTACT_ID, Data.MIMETYPE, Data.DATA1};
        String[] kinds = {Phone.CONTENT_ITEM_TYPE, Email.CONTENT_ITEM_TYPE, Organization.CONTENT_ITEM_TYPE};
        try (Cursor cursor = resolver.query(Data.CONTENT_URI, fields,
                Data.MIMETYPE + " IN (?,?,?)", kinds, Data.IS_SUPER_PRIMARY + " DESC")) {
            if (cursor == null) {
                throw new IllegalStateException();
            }
            while (cursor.moveToNext()) {
                Person person = all.get(cursor.getLong(0));
                String value = cursor.getString(2);
                if (person == null || value == null || value.trim().isEmpty()) {
                    continue;
                }
                switch (cursor.getString(1)) {
                    case Phone.CONTENT_ITEM_TYPE:
                        person.phones.add(value);
                        break;
                    case Email.CONTENT_ITEM_TYPE:
                        person.emails.add(value);
                        break;
                    default:
                        person.company = value;
                }
            }
        }
        return new ArrayList<>(all.values());
    }

    private static final class Person {
        final Uri uri;
        final String name;
        String company = "";
        final LinkedHashSet<String> phones = new LinkedHashSet<>();
        final LinkedHashSet<String> emails = new LinkedHashSet<>();

        Person(Uri uri, String name) {
            this.uri = uri;
            this.name = name == null || name.isEmpty() ? "Unnamed contact" : name;
        }
    }
}
