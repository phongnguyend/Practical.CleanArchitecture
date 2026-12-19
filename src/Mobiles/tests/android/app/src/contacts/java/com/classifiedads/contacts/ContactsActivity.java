package com.classifiedads.contacts;

import android.Manifest;
import android.app.Activity;
import android.content.ContentProvider;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.ContactsContract.CommonDataKinds.Email;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.ContactsContract.Contacts;
import android.provider.ContactsContract.Data;
import android.widget.Button;
import android.widget.LinearLayout;


// The harness declares no contacts permissions. All data and intent results stay in memory.
@android.annotation.TargetApi(29)
public final class ContactsActivity extends Activity {
    private final Directory provider = new Directory();
    private ContentResolver directory;
    private ContactsPanel panel;
    public volatile Intent lastIntent;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        directory = ContentResolver.wrap(provider);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        root.setFocusableInTouchMode(true);
        root.requestFocus();
        panel = new ContactsPanel(this, false, () -> {});
        Button add = new Button(this);
        add.setText("Add contact");
        add.setAllCaps(false);
        add.setOnClickListener(view -> panel.addContact());
        root.addView(add);
        // A 320 dp screen with 16 dp workspace margins on either side.
        int width = Math.round(288 * getResources().getDisplayMetrics().density);
        root.addView(panel.getPanelView(), width, LinearLayout.LayoutParams.MATCH_PARENT);
        setContentView(root);
    }

    @Override public ContentResolver getContentResolver() {
        return directory == null ? super.getContentResolver() : directory;
    }

    @Override public int checkSelfPermission(String permission) {
        if (Manifest.permission.READ_CONTACTS.equals(permission) || Manifest.permission.WRITE_CONTACTS.equals(permission)) {
            return PackageManager.PERMISSION_GRANTED;
        }
        return super.checkSelfPermission(permission);
    }

    @Override public void startActivity(Intent intent) {
        lastIntent = intent;
        if (Intent.ACTION_INSERT.equals(intent.getAction())) {
            provider.name = "Sample Person";
            provider.added = true;
        } else if (Intent.ACTION_EDIT.equals(intent.getAction()) && Directory.URI.equals(intent.getData())) {
            provider.name = "Updated Person";
        }
        panel.reload();
    }

    private static final class Directory extends ContentProvider {
        static final Uri URI = Contacts.getLookupUri(7, "sample");
        volatile String name;
        volatile boolean added;

        @Override public boolean onCreate() {
            return true;
        }

        @Override public Cursor query(Uri uri, String[] projection, String where, String[] args, String order) {
            MatrixCursor rows = new MatrixCursor(projection);
            if (added && Contacts.CONTENT_URI.equals(uri)) {
                if (name != null) {
                    rows.addRow(new Object[]{7, "sample", name});
                }
                rows.addRow(new Object[]{8, "second", "Other Person"});
            } else if (added && Data.CONTENT_URI.equals(uri)) {
                if (name != null) {
                    rows.addRow(new Object[]{7, Phone.CONTENT_ITEM_TYPE, "202-555-0142"});
                    rows.addRow(new Object[]{7, Email.CONTENT_ITEM_TYPE, "sample@example.test"});
                }
                rows.addRow(new Object[]{8, Email.CONTENT_ITEM_TYPE, "other@example.test"});
            }
            return rows;
        }

        @Override public int delete(Uri uri, String where, String[] args) {
            if (!URI.equals(uri)) {
                throw new AssertionError("Unexpected deletion target");
            }
            name = null;
            return 1;
        }

        @Override public String getType(Uri uri) {
            return null;
        }

        @Override public Uri insert(Uri uri, ContentValues values) {
            throw new UnsupportedOperationException();
        }

        @Override public int update(Uri uri, ContentValues values, String where, String[] args) {
            throw new UnsupportedOperationException();
        }
    }
}
