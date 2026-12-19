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
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;
import java.util.UUID;
import org.junit.Test;
import static org.junit.Assert.*;

public class CalendarProviderTest {
    @Test
    public void writesOnlyToTemporaryLocalCalendar() {
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        Context context = instrumentation.getTargetContext();
        UiDevice device = UiDevice.getInstance(instrumentation);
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

            context.startActivity(new Intent(context, CalendarActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            assertTrue(device.wait(Until.hasObject(By.desc("Back to Playgrounds")), 10000));
            assertTrue(device.wait(Until.hasObject(By.desc("Next month")), 10000));
            String otherDay = date.get(Calendar.DAY_OF_MONTH) == 1 ? "2" : "1";
            device.findObject(By.text(otherDay)).click();
            assertTrue(device.wait(Until.gone(By.text(name + " updated")), 5000));
            device.findObject(By.text("Add event")).click();
            assertTrue(device.wait(Until.hasObject(By.desc("Title")), 5000));
            device.findObject(By.res("android", "button2")).click();
            UiObject2 nextMonth = device.wait(Until.findObject(By.desc("Next month")), 5000);
            assertNotNull(nextMonth);
            nextMonth.click();
            Calendar next = (Calendar) date.clone();
            next.add(Calendar.MONTH, 1);
            String heading = new SimpleDateFormat("MMMM yyyy", Locale.getDefault()).format(next.getTime());
            assertTrue(device.wait(Until.hasObject(By.text(heading)), 5000));
            device.findObject(By.text("Today")).click();
            openEvent(device, name + " updated");
            device.findObject(By.text("Edit")).click();
            UiObject2 title = device.wait(Until.findObject(By.desc("Title")), 5000);
            assertNotNull(title);
            title.setText(name + " edited");
            device.findObject(By.text("All day")).click();
            device.findObject(By.res("android", "button1")).click();
            openEvent(device, name + " edited");
            long midnight = MonthGrid.utcDate(date);
            PhoneCalendar.Event edited = lookup(resolver, midnight, midnight + 86400000L, id);
            assertNotNull(edited);
            assertEquals(name + " edited", edited.title);
            assertTrue(edited.allDay);
            assertEquals(midnight, edited.start);
            assertEquals(midnight + 86400000L, edited.end);

            device.findObject(By.text("Delete")).click();
            assertTrue(device.wait(Until.hasObject(By.text("Delete event?")), 5000));
            device.findObject(By.res("android", "button1")).click();
            assertTrue(device.wait(Until.gone(By.text(name + " edited")), 5000));
            device.pressBack();
            assertNull(lookup(resolver, midnight, midnight + 86400000L, id));
        } finally {
            resolver.delete(ContentUris.withAppendedId(calendars, id), null, null);
        }
    }

    private void openEvent(UiDevice device, String title) {
        // The editor also contains the new title while Save is still in progress.
        UiObject2 label = device.wait(Until.findObject(By.clazz("android.widget.TextView").text(title)), 10000);
        assertNotNull("Expected the saved event in the calendar list", label);
        label.click();
        assertTrue(device.wait(Until.hasObject(By.text("Edit")), 5000));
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
