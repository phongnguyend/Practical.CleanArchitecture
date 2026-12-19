package com.classifiedads.contacts;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.provider.ContactsContract.CommonDataKinds.Email;
import android.provider.ContactsContract.CommonDataKinds.Organization;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.ContactsContract.Contacts;
import android.provider.ContactsContract.Data;
import android.provider.Settings;
import android.telephony.PhoneNumberUtils;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class ContactsPanel {
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private final Activity activity;
    private final LinearLayout panel;
    private final Runnable changed;
    private final int ink, muted, accent, surface, border;
    private final List<Person> people = new ArrayList<>();
    private final List<Person> visible = new ArrayList<>();
    private final Directory adapter = new Directory();
    private final TextView summary;
    private final TextView[] filters = new TextView[3];
    private final EditText search;
    private final ListView list;
    private final LinearLayout directory;
    private final LinearLayout permission;
    private int filter;
    private int generation;
    private boolean requested;

    public ContactsPanel(Activity activity, boolean dark, Runnable changed) {
        this.activity = activity;
        this.changed = changed;
        ink = dark ? 0xfff1f5f9 : 0xff1e293b;
        muted = dark ? 0xffb0bfd3 : 0xff52637a;
        accent = dark ? 0xffb6b5ff : 0xff4338ca;
        surface = dark ? 0xff1e293b : 0xffffffff;
        border = dark ? 0xff40516a : 0xffd5dfea;
        panel = new LinearLayout(activity) {
            @Override protected void onAttachedToWindow() {
                super.onAttachedToWindow();
                post(ContactsPanel.this::reload);
            }

            @Override protected void onDetachedFromWindow() {
                generation++;
                people.clear();
                visible.clear();
                super.onDetachedFromWindow();
            }

            @Override public void onWindowFocusChanged(boolean focused) {
                super.onWindowFocusChanged(focused);
                if (focused) {
                    reload();
                }
            }
        };
        panel.setOrientation(LinearLayout.VERTICAL);
        permission = column();
        permission.setGravity(Gravity.CENTER);
        permission.setPadding(dp(20), dp(24), dp(20), dp(24));
        permission.setBackground(shape(surface, 16));
        TextView title = label("Device contacts", 20, ink);
        title.setTypeface(null, Typeface.BOLD);
        permission.addView(title);
        TextView message = label("Allow access to browse and manage contacts on this phone. Changes may sync with linked accounts.", 15, muted);
        message.setMaxLines(6);
        message.setGravity(Gravity.CENTER);
        message.setPadding(0, dp(12), 0, dp(20));
        permission.addView(message);
        TextView allow = button("Allow contacts access");
        allow.setOnClickListener(v -> requestAccess());
        permission.addView(allow);
        TextView settings = button("Open settings");
        settings.setOnClickListener(v -> launch(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + activity.getPackageName()))));
        permission.addView(settings);
        panel.addView(permission);
        directory = column();
        directory.setVisibility(View.GONE);
        panel.addView(directory, -1, -1);
        search = new EditText(activity);
        search.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        search.setHint("Search name, phone or email");
        search.setHintTextColor(muted);
        search.setSingleLine();
        search.setTextSize(16);
        search.setTextColor(ink);
        search.setBackground(shape(surface, 12));
        search.setPadding(dp(14), 0, dp(14), 0);
        directory.addView(search, -1, dp(50));
        LinearLayout tabs = new LinearLayout(activity);
        tabs.setPadding(0, dp(12), 0, 0);
        directory.addView(tabs);
        String[] titles = {"All", "Phone", "Email"};
        for (int i = 0; i < titles.length; i++) {
            int index = i;
            TextView tab = button(titles[i]);
            tab.setSingleLine();
            tab.setCompoundDrawablesRelativeWithIntrinsicBounds(filterIcon(i), null, null, null);
            tab.setCompoundDrawablePadding(dp(6));
            tab.addOnLayoutChangeListener((view, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> {
                int width = right - left;
                int textWidth = (int) Math.ceil(tab.getPaint().measureText(titles[index]));
                int inset = Math.max(0, (width - dp(18) - tab.getCompoundDrawablePadding() - textWidth) / 2);
                tab.setPaddingRelative(inset, 0, inset, 0);
            });
            filters[i] = tab;
            tab.setOnClickListener(v -> {
                filter = index;
                applyFilter();
                listToTop();
            });
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0, dp(44), 1);
            params.leftMargin = i == 0 ? 0 : dp(8);
            tabs.addView(tab, params);
        }
        summary = label("", 14, muted);
        summary.setPadding(0, dp(14), 0, dp(10));
        directory.addView(summary);
        list = new ListView(activity);
        list.setDividerHeight(dp(1));
        list.setClipToPadding(false);
        list.setPadding(0, 0, 0, dp(88));
        list.setAdapter(adapter);
        list.setOnItemClickListener((parent, view, position, id) -> details(visible.get(position)));
        directory.addView(list, -1, -1);
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence text, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence text, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable text) {
                applyFilter();
                listToTop();
            }
        });
    }

    public View getPanelView() {
        return panel;
    }

    public boolean canAdd() {
        return activity.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestAccess() {
        if (requested && !activity.shouldShowRequestPermissionRationale(Manifest.permission.READ_CONTACTS)) {
            launch(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.getPackageName())));
            return;
        }
        requested = true;
        activity.requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, 4851);
    }

    public void reload() {
        if (!panel.isAttachedToWindow()) {
            return;
        }
        int request = ++generation;
        boolean allowed = canAdd();
        permission.setVisibility(allowed ? View.GONE : View.VISIBLE);
        directory.setVisibility(allowed ? View.VISIBLE : View.GONE);
        changed.run();
        if (!allowed) {
            people.clear();
            applyFilter();
            return;
        }
        summary.setText("Loading contacts...");
        WORKER.execute(() -> {
            try {
                List<Person> loaded = readContacts();
                activity.runOnUiThread(() -> {
                    if (request == generation && canAdd()) {
                        people.clear();
                        people.addAll(loaded);
                        applyFilter();
                    }
                });
            } catch (RuntimeException ex) {
                activity.runOnUiThread(() -> {
                    if (request == generation) {
                        people.clear();
                        applyFilter();
                        summary.setText("Could not load contacts. Check permissions and refresh.");
                    }
                });
            }
        });
    }

    private List<Person> readContacts() {
        LinkedHashMap<Long, Person> all = new LinkedHashMap<>();
        String[] columns = {Contacts._ID, Contacts.LOOKUP_KEY, Contacts.DISPLAY_NAME_PRIMARY};
        try (Cursor cursor = activity.getContentResolver().query(Contacts.CONTENT_URI, columns, null, null, Contacts.SORT_KEY_PRIMARY)) {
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
        try (Cursor cursor = activity.getContentResolver().query(Data.CONTENT_URI, fields,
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

    private void listToTop() {
        list.setSelection(0);
    }

    private void applyFilter() {
        String query = search.getText().toString().trim().toLowerCase(Locale.ROOT);
        String digits = query.replaceAll("[^0-9]", "");
        visible.clear();
        for (Person person : people) {
            if ((filter == 1 && person.phones.isEmpty()) || (filter == 2 && person.emails.isEmpty())) {
                continue;
            }
            if (person.matches(query, digits)) {
                visible.add(person);
            }
        }
        for (int i = 0; i < filters.length; i++) {
            boolean active = i == filter;
            filters[i].setSelected(active);
            int color = active ? 0xffffffff : ink;
            filters[i].setTextColor(color);
            filters[i].setCompoundDrawableTintList(ColorStateList.valueOf(color));
            filters[i].setBackground(shape(active ? 0xff4f46e5 : surface, 12));
        }
        int count = visible.size();
        summary.setText(count > 0 ? count + (count == 1 ? " contact" : " contacts")
                : people.isEmpty() ? "No contacts yet." : "No matching contacts.");
        adapter.notifyDataSetChanged();
    }

    public void addContact() {
        launch(new Intent(Intent.ACTION_INSERT).setType(Contacts.CONTENT_TYPE).putExtra("finishActivityOnSaveCompleted", true));
    }

    private void launch(Intent intent) {
        try {
            activity.startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException ex) {
            Toast.makeText(activity, "No app is available for this action.", Toast.LENGTH_LONG).show();
        }
    }

    private void details(Person person) {
        List<String> labels = new ArrayList<>();
        List<Runnable> actions = new ArrayList<>();
        for (String phone : person.phones) {
            labels.add("Call  " + phone);
            actions.add(() -> launch(new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", phone, null))));
            labels.add("Message  " + phone);
            actions.add(() -> launch(new Intent(Intent.ACTION_SENDTO, Uri.fromParts("smsto", phone, null))));
        }
        for (String email : person.emails) {
            labels.add("Email  " + email);
            actions.add(() -> launch(new Intent(Intent.ACTION_SENDTO, Uri.fromParts("mailto", email, null))));
        }
        labels.add("View full contact");
        actions.add(() -> launch(new Intent(Intent.ACTION_VIEW, person.uri)));
        labels.add("Edit contact");
        actions.add(() -> launch(new Intent(Intent.ACTION_EDIT).setDataAndType(person.uri, Contacts.CONTENT_ITEM_TYPE)
                .putExtra("finishActivityOnSaveCompleted", true)));
        labels.add("Delete contact");
        actions.add(() -> confirmDelete(person));
        new AlertDialog.Builder(activity).setTitle(person.name)
                .setItems(labels.toArray(new String[0]), (dialog, index) -> actions.get(index).run())
                .setNegativeButton("Cancel", null).show();
    }

    private void confirmDelete(Person person) {
        if (activity.checkSelfPermission(Manifest.permission.WRITE_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            activity.requestPermissions(new String[]{Manifest.permission.WRITE_CONTACTS}, 4852);
            Toast.makeText(activity, "Allow changes, then select Delete contact again.", Toast.LENGTH_LONG).show();
            return;
        }
        AlertDialog dialog = new AlertDialog.Builder(activity).setTitle("Delete contact?")
                .setMessage("Delete " + person.name + " from this phone and linked accounts? This may sync to other devices.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Delete", (d, which) -> WORKER.execute(() -> {
                    boolean removed;
                    try {
                        removed = activity.getContentResolver().delete(person.uri, null, null) > 0;
                    } catch (RuntimeException ex) {
                        removed = false;
                    }
                    String message = removed ? "Contact deleted." : "Could not delete this contact.";
                    activity.runOnUiThread(() -> {
                        Toast.makeText(activity, message, Toast.LENGTH_SHORT).show();
                        reload();
                    });
                })).show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setTextColor(0xffdc2626);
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

        boolean matches(String query, String digits) {
            if (query.isEmpty() || name.toLowerCase(Locale.ROOT).contains(query)
                    || company.toLowerCase(Locale.ROOT).contains(query)) {
                return true;
            }
            for (String email : emails) {
                if (email.toLowerCase(Locale.ROOT).contains(query)) {
                    return true;
                }
            }
            for (String phone : phones) {
                if (phone.contains(query) || (!digits.isEmpty() && query.matches("[+0-9 ().-]+") && PhoneNumberUtils.normalizeNumber(phone).contains(digits))) {
                    return true;
                }
            }
            return false;
        }

        String subtitle() {
            if (!phones.isEmpty()) {
                return phones.iterator().next();
            }
            return emails.isEmpty() ? company : emails.iterator().next();
        }
    }

    private final class Directory extends BaseAdapter {
        @Override public int getCount() {
            return visible.size();
        }

        @Override public Person getItem(int position) {
            return visible.get(position);
        }

        @Override public long getItemId(int position) {
            return position;
        }

        @Override public View getView(int position, View recycled, ViewGroup parent) {
            Person person = getItem(position);
            LinearLayout row = (LinearLayout) recycled;
            if (row == null) {
                row = new LinearLayout(activity);
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setPadding(dp(12), dp(12), dp(12), dp(12));
                row.setBackgroundColor(surface);
                TextView avatar = label("", 18, accent);
                avatar.setGravity(Gravity.CENTER);
                avatar.setBackground(shape(darkTint(), 22));
                row.addView(avatar, dp(44), dp(44));
                LinearLayout text = column();
                text.setPadding(dp(12), 0, dp(8), 0);
                TextView title = label("", 16, ink);
                title.setTypeface(null, Typeface.BOLD);
                text.addView(title);
                text.addView(label("", 14, muted));
                row.addView(text, new LinearLayout.LayoutParams(0, -2, 1));
                row.addView(label("\u203a", 24, muted));
            }
            ((TextView) row.getChildAt(0)).setText(person.name.substring(0, person.name.offsetByCodePoints(0, 1)).toUpperCase(Locale.getDefault()));
            LinearLayout text = (LinearLayout) row.getChildAt(1);
            ((TextView) text.getChildAt(0)).setText(person.name);
            ((TextView) text.getChildAt(1)).setText(person.subtitle());
            return row;
        }
    }

    private BitmapDrawable filterIcon(int index) {
        int size = dp(18);
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        canvas.scale(size / 24f, size / 24f);
        Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
        pen.setStyle(Paint.Style.STROKE);
        pen.setStrokeWidth(2);
        pen.setStrokeCap(Paint.Cap.ROUND);
        pen.setStrokeJoin(Paint.Join.ROUND);
        if (index == 0) {
            canvas.drawCircle(9, 8, 4, pen);
            canvas.drawArc(2, 15, 16, 25, 180, 180, false, pen);
            canvas.drawArc(12, 4, 20, 12, -70, 140, false, pen);
            canvas.drawArc(12, 15, 22, 25, -70, 70, false, pen);
        } else if (index == 1) {
            Path phone = new Path();
            phone.moveTo(5, 3);
            phone.lineTo(9, 3);
            phone.lineTo(11, 8);
            phone.lineTo(8, 11);
            phone.quadTo(10, 15, 14, 16);
            phone.lineTo(17, 13);
            phone.lineTo(22, 15);
            phone.lineTo(22, 19);
            phone.quadTo(22, 22, 18, 21);
            phone.cubicTo(10, 20, 4, 14, 3, 7);
            phone.quadTo(2, 3, 5, 3);
            canvas.drawPath(phone, pen);
        } else {
            canvas.drawRoundRect(2, 5, 22, 19, 3, 3, pen);
            canvas.drawLine(3, 7, 12, 13, pen);
            canvas.drawLine(12, 13, 21, 7, pen);
        }
        return new BitmapDrawable(activity.getResources(), bitmap);
    }

    private int darkTint() {
        return surface == 0xffffffff ? 0xffeef2ff : 0xff36355c;
    }

    private int dp(int value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
    }

    private GradientDrawable shape(int color, int radius) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(dp(radius));
        drawable.setStroke(dp(1), border);
        return drawable;
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(activity);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private TextView label(String text, int size, int color) {
        TextView view = new TextView(activity);
        view.setText(text);
        view.setTextColor(color);
        view.setTextSize(size);
        view.setMaxLines(2);
        view.setEllipsize(android.text.TextUtils.TruncateAt.END);
        return view;
    }

    private TextView button(String text) {
        TextView view = label(text, 15, accent);
        view.setMinHeight(dp(48));
        view.setGravity(Gravity.CENTER);
        view.setTypeface(null, Typeface.BOLD);
        view.setClickable(true);
        view.setFocusable(true);
        return view;
    }
}
