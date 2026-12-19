package com.classifiedads.calendar;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract.Calendars;
import android.provider.CalendarContract.Events;
import android.provider.CalendarContract.Instances;
import android.text.TextUtils;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;

final class PhoneCalendar {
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
