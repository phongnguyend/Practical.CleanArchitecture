package com.classifiedads.calendar;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract.Calendars;
import android.provider.CalendarContract.Events;
import android.provider.CalendarContract.Instances;
import android.provider.Settings;
import android.text.TextUtils;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public final class PhoneCalendar {
    public static String execute(Activity activity, String request) throws Exception {
        JSONObject args = new JSONObject(request);
        String action = args.getString("action");
        String read = Manifest.permission.READ_CALENDAR;
        String write = Manifest.permission.WRITE_CALENDAR;
        if ("allow".equals(action)) {
            activity.runOnUiThread(() -> activity.requestPermissions(new String[]{read, write}, 4850));
            return "{}";
        }
        if ("settings".equals(action)) {
            activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + activity.getPackageName())));
            return "{}";
        }
        if (activity.checkSelfPermission(read) != PackageManager.PERMISSION_GRANTED
                || activity.checkSelfPermission(write) != PackageManager.PERMISSION_GRANTED) {
            return new JSONObject().put("allowed", false).toString();
        }
        ContentResolver resolver = activity.getContentResolver();
        long start = args.getLong("start");
        long end = args.getLong("end");
        if (end <= start) {
            throw new IllegalArgumentException("End must follow start.");
        }
        if ("load".equals(action)) {
            return load(resolver, start, end);
        }
        boolean allDay = args.optBoolean("allDay");
        long from = allDay ? midnight(start, false) : start;
        long until = allDay ? midnight(end, false) : end;
        long previous = args.optLong("previous", from);
        PhoneCalendar data = new PhoneCalendar(resolver, previous - 86400000L, previous + 86400000L);
        Source source = data.sources.get(args.getLong("source"));
        Event event = null;
        if (args.has("id")) {
            long id = args.getLong("id");
            for (Event candidate : data.events) {
                if (candidate.id == id && candidate.source == source && candidate.start == previous) {
                    event = candidate;
                    break;
                }
            }
            if (event == null) {
                throw new IllegalStateException("Event changed. Refresh first.");
            }
        }
        if ("save".equals(action) && source != null) {
            save(resolver, event, source, args.getString("title").trim(), args.optString("location"), from, until, allDay);
        } else if ("delete".equals(action) && event != null) {
            delete(resolver, event);
        } else {
            throw new IllegalArgumentException();
        }
        return "{}";
    }

    // Android stores all-day boundaries at UTC midnight, irrespective of local time.
    private static long midnight(long time, boolean toLocal) {
        TimeZone utc = TimeZone.getTimeZone("UTC");
        Calendar from = Calendar.getInstance(toLocal ? utc : TimeZone.getDefault());
        from.setTimeInMillis(time);
        Calendar to = Calendar.getInstance(toLocal ? TimeZone.getDefault() : utc);
        to.clear();
        to.set(from.get(Calendar.YEAR), from.get(Calendar.MONTH), from.get(Calendar.DAY_OF_MONTH));
        return to.getTimeInMillis();
    }

    private static String load(ContentResolver resolver, long start, long end) throws Exception {
        PhoneCalendar data = new PhoneCalendar(resolver, start - 86400000L, end + 86400000L);
        JSONArray sources = new JSONArray();
        JSONArray items = new JSONArray();
        for (Source source : data.sources.values()) {
            if (source.writable) {
                sources.put(new JSONObject().put("id", Long.toString(source.id)).put("name", source.name));
            }
        }
        for (Event event : data.events) {
            long from = event.allDay ? midnight(event.start, true) : event.start;
            long until = event.allDay ? midnight(event.end, true) : event.end;
            if (from >= end || until < start) {
                continue;
            }
            items.put(new JSONObject().put("id", Long.toString(event.id))
                    .put("source", Long.toString(event.source.id)).put("calendar", event.source.name)
                    .put("title", event.title == null ? "" : event.title)
                    .put("location", event.location == null ? "" : event.location)
                    .put("start", from).put("end", until).put("previous", event.start)
                    .put("color", event.color & 0xffffff).put("allDay", event.allDay)
                    .put("editable", event.source.writable && !event.recurring));
        }
        return new JSONObject().put("allowed", true).put("sources", sources).put("items", items).toString();
    }

    static final class Source {
        final long id;
        final String name;
        final boolean writable;

        Source(Cursor row) {
            id = row.getLong(0);
            name = row.getString(1);
            writable = row.getInt(2) >= Calendars.CAL_ACCESS_CONTRIBUTOR;
        }

        @Override
        public String toString() {
            return name;
        }
    }

    static final class Event {
        final Source source;
        final long id, start, end;
        final String title, location;
        final boolean allDay, recurring;
        final int color;

        Event(Source source, Cursor row) {
            this.source = source;
            id = row.getLong(0);
            title = row.getString(1);
            location = row.getString(2);
            start = row.getLong(3);
            end = row.getLong(4);
            allDay = row.getInt(5) != 0;
            color = row.isNull(10) ? 0xff4f46e5 : row.getInt(10) | 0xff000000;
            recurring = !TextUtils.isEmpty(row.getString(6)) || !TextUtils.isEmpty(row.getString(7)) || !row.isNull(8);
        }
    }

    final Map<Long, Source> sources = new LinkedHashMap<>();
    final List<Event> events = new ArrayList<>();

    PhoneCalendar(ContentResolver resolver, long start, long end) {
        String[] fields = { Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.CALENDAR_ACCESS_LEVEL };
        try (Cursor rows = resolver.query(Calendars.CONTENT_URI, fields,
                Calendars.VISIBLE + "=1 AND " + Calendars.CALENDAR_ACCESS_LEVEL + ">=?",
                new String[]{ String.valueOf(Calendars.CAL_ACCESS_READ) }, Calendars.CALENDAR_DISPLAY_NAME)) {
            if (rows == null) {
                throw new IllegalStateException();
            }
            while (rows.moveToNext()) {
                Source source = new Source(rows);
                sources.put(source.id, source);
            }
        }

        Uri.Builder query = Instances.CONTENT_URI.buildUpon();
        ContentUris.appendId(query, start);
        ContentUris.appendId(query, end);
        String[] columns = { Instances.EVENT_ID, Events.TITLE, Events.EVENT_LOCATION, Instances.BEGIN,
                Instances.END, Events.ALL_DAY, Events.RRULE, Events.RDATE, Events.ORIGINAL_ID, Events.CALENDAR_ID, Events.DISPLAY_COLOR };
        try (Cursor rows = resolver.query(query.build(), columns, Events.DELETED + "=0 AND " +
                Events.STATUS + " IS NOT " + Events.STATUS_CANCELED, null, Instances.BEGIN + " ASC")) {
            if (rows == null) {
                throw new IllegalStateException();
            }
            while (rows.moveToNext()) {
                Source source = sources.get(rows.getLong(9));
                if (source != null && rows.getLong(3) < end && rows.getLong(4) >= start) {
                    events.add(new Event(source, rows));
                }
            }
        }
    }

    static void save(ContentResolver resolver, Event original, Source source, String title,
                     String location, long start, long end, boolean allDay) {
        if (!source.writable || title.trim().isEmpty() || start >= end) {
            throw new IllegalArgumentException();
        }
        ContentValues values = new ContentValues();
        values.put(Events.TITLE, title);
        values.put(Events.EVENT_LOCATION, location);
        values.put(Events.DTSTART, start);
        values.put(Events.DTEND, end);
        if (original == null || original.allDay != allDay) {
            values.put(Events.ALL_DAY, allDay ? 1 : 0);
            values.put(Events.EVENT_TIMEZONE, allDay ? "UTC" : TimeZone.getDefault().getID());
        }
        if (original == null) {
            values.put(Events.CALENDAR_ID, source.id);
            if (resolver.insert(Events.CONTENT_URI, values) == null) {
                throw new IllegalStateException();
            }
        } else {
            change(resolver, original, values);
        }
    }

    static void delete(ContentResolver resolver, Event event) {
        change(resolver, event, null);
    }

    private static void change(ContentResolver resolver, Event event, ContentValues values) {
        if (!event.source.writable || event.recurring) {
            throw new IllegalArgumentException();
        }
        Uri uri = Events.CONTENT_URI;
        String where = Events._ID + "=? AND " + Events.CALENDAR_ID + "=? AND " + Events.DELETED + "=0 AND " +
                Events.DTSTART + "=? AND " + Events.DTEND + "=? AND " +
                Events.RRULE + " IS NULL AND " + Events.RDATE + " IS NULL AND " + Events.ORIGINAL_ID + " IS NULL";
        String[] args = { String.valueOf(event.id), String.valueOf(event.source.id), String.valueOf(event.start), String.valueOf(event.end) };
        int count = values == null ? resolver.delete(uri, where, args) : resolver.update(uri, values, where, args);
        if (count != 1) {
            throw new IllegalStateException();
        }
    }
}
