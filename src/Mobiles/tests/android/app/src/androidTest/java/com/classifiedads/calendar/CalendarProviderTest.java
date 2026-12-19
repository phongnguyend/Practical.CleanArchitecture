package com.classifiedads.calendar;

import android.Manifest;
import android.app.Instrumentation;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.CalendarContract;
import android.provider.CalendarContract.Calendars;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.Calendar;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import static org.junit.Assert.*;

public class CalendarProviderTest {
    @Test
    public void writesOnlyToTemporaryLocalCalendar() throws Exception {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        Context context = instrumentation.getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        String name = "Calendar test " + UUID.randomUUID();
        for (String permission : new String[]{ Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR }) {
            instrumentation.getUiAutomation().grantRuntimePermission(context.getPackageName(), permission);
        }

        Uri calendars = Calendars.CONTENT_URI.buildUpon()
                .appendQueryParameter(CalendarContract.CALLER_IS_SYNCADAPTER, "true")
                .appendQueryParameter(Calendars.ACCOUNT_NAME, name)
                .appendQueryParameter(Calendars.ACCOUNT_TYPE, CalendarContract.ACCOUNT_TYPE_LOCAL).build();
        ContentValues source = new ContentValues();
        source.put(Calendars.ACCOUNT_NAME, name);
        source.put(Calendars.ACCOUNT_TYPE, CalendarContract.ACCOUNT_TYPE_LOCAL);
        source.put(Calendars.NAME, name);
        source.put(Calendars.CALENDAR_DISPLAY_NAME, name);
        source.put(Calendars.CALENDAR_ACCESS_LEVEL, Calendars.CAL_ACCESS_OWNER);
        source.put(Calendars.OWNER_ACCOUNT, name);
        source.put(Calendars.CALENDAR_COLOR, 0xff4f46e5);
        source.put(Calendars.VISIBLE, 1);
        source.put(Calendars.SYNC_EVENTS, 1);
        Uri inserted = resolver.insert(calendars, source);
        assertNotNull(inserted);
        long id = ContentUris.parseId(inserted);
        try {
            Calendar date = Calendar.getInstance();
            date.set(Calendar.HOUR_OF_DAY, 10);
            date.set(Calendar.MINUTE, 0);
            date.set(Calendar.SECOND, 0);
            date.set(Calendar.MILLISECOND, 0);
            long start = date.getTimeInMillis();
            long end = start + 3600000;
            PhoneCalendar.Source target = new PhoneCalendar(resolver, start, end).sources.get(id);
            assertNotNull(target);
            assertTrue(target.writable);
            PhoneCalendar.save(resolver, null, target, name, "Room A", start, end, false);
            PhoneCalendar.Event created = lookup(resolver, start, end, id);
            assertNotNull(created);
            assertEquals(name, created.title);
            assertEquals("Room A", created.location);
            PhoneCalendar.save(resolver, created, target, name + " updated", "Room B", start, end + 60000, false);
            PhoneCalendar.Event updated = lookup(resolver, start, end, id);
            assertNotNull(updated);
            assertEquals(created.id, updated.id);
            assertEquals(name + " updated", updated.title);
            assertEquals(end + 60000, updated.end);
            assertEquals("Room B", updated.location);

            Intent launch = new Intent(context, CalendarActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            CalendarActivity activity = (CalendarActivity) instrumentation.startActivitySync(launch);
            try {
                date.set(Calendar.HOUR_OF_DAY, 0);
                long midnight = date.getTimeInMillis();
                date.add(Calendar.DAY_OF_MONTH, 1);
                long tomorrow = date.getTimeInMillis();
                JSONObject request = new JSONObject().put("action", "save").put("source", id)
                        .put("id", created.id).put("previous", start).put("title", name + " edited")
                        .put("allDay", true).put("start", midnight).put("end", tomorrow);
                PhoneCalendar.execute(activity, request.toString());
                JSONObject query = new JSONObject().put("action", "load").put("start", midnight).put("end", tomorrow);
                JSONArray items = new JSONObject(PhoneCalendar.execute(activity, query.toString())).getJSONArray("items");
                JSONObject edited = null;
                for (int i = 0; i < items.length(); i++) {
                    JSONObject candidate = items.getJSONObject(i);
                    if (candidate.getLong("source") == id && candidate.getLong("id") == created.id) {
                        edited = candidate;
                    }
                }
                assertNotNull(edited);
                assertEquals(name + " edited", edited.getString("title"));
                assertTrue(edited.getBoolean("allDay"));
                assertEquals(midnight, edited.getLong("start"));
                assertEquals(tomorrow, edited.getLong("end"));
                PhoneCalendar.execute(activity, edited.put("action", "delete").toString());
                assertNull(lookup(resolver, midnight - 86400000L, tomorrow + 86400000L, id));
            } finally {
                instrumentation.runOnMainSync(activity::finish);
            }
        } finally {
            resolver.delete(ContentUris.withAppendedId(calendars, id), null, null);
        }
    }

    private PhoneCalendar.Event lookup(ContentResolver resolver, long start, long end, long id) {
        for (PhoneCalendar.Event event : new PhoneCalendar(resolver, start, end).events) {
            if (event.source.id == id) {
                return event;
            }
        }
        return null;
    }
}
