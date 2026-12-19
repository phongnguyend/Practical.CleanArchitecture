package com.classifiedads.calendar;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.appcompat.widget.AppCompatTextView;
import java.text.DateFormatSymbols;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

final class MonthGrid extends LinearLayout {
    enum Mode {
        COMPACT("Compact", 46), STACKED("Stacked", 58), DETAILS("Details", 80), LIST("List", 0);

        final String label;
        final int height;

        Mode(String label, int height) {
            this.label = label;
            this.height = height;
        }
    }

    private final Mode mode;

    interface Selection {
        void select(Calendar date, List<PhoneCalendar.Event> events);
    }

    private final int accent, ink, muted;
    private final Calendar today = Calendar.getInstance();
    private final List<Day> days = new ArrayList<>();
    private final Selection selection;

    MonthGrid(Context context, Calendar selected, List<PhoneCalendar.Event> events,
              int accent, int ink, int muted, Mode mode, Selection selection) {
        super(context);
        this.mode = mode;
        this.accent = accent;
        this.ink = ink;
        this.muted = muted;
        this.selection = selection;
        setOrientation(VERTICAL);
        Calendar cursor = (Calendar) selected.clone();
        cursor.set(Calendar.DAY_OF_MONTH, 1);
        int first = cursor.getFirstDayOfWeek();
        int offset = (cursor.get(Calendar.DAY_OF_WEEK) - first + 7) % 7;
        String[] labels = DateFormatSymbols.getInstance().getShortWeekdays();
        LinearLayout week = week();
        for (int i = 0; i < 7; i++) {
            TextView label = new TextView(context);
            label.setText(labels[(first - 1 + i) % 7 + 1]);
            label.setGravity(Gravity.CENTER);
            label.setTextSize(12);
            label.setTextColor(muted);
            week.addView(label, new LayoutParams(0, dp(32), 1));
        }
        Context dayContext = new ContextThemeWrapper(context, androidx.appcompat.R.style.Theme_AppCompat_DayNight);
        int count = cursor.getActualMaximum(Calendar.DAY_OF_MONTH);
        int cells = ((offset + count + 6) / 7) * 7;
        for (int cell = 0; cell < cells; cell++) {
            if (cell % 7 == 0) {
                week = week();
            }
            View item = new View(context);
            if (cell >= offset && cell < offset + count) {
                Day day = new Day(dayContext, (Calendar) cursor.clone(), events);
                days.add(day);
                item = day;
                cursor.add(Calendar.DAY_OF_MONTH, 1);
            }
            week.addView(item, new LayoutParams(0, dp(mode.height), 1));
        }
        select(days.get(selected.get(Calendar.DAY_OF_MONTH) - 1));
    }

    private void select(Day day) {
        for (Day item : days) {
            item.setSelected(item == day);
            item.invalidate();
        }
        selection.select(day.date, day.events);
    }

    private LinearLayout week() {
        LinearLayout week = new LinearLayout(getContext());
        addView(week, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));
        return week;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    // Android stores an all-day date at midnight UTC, regardless of the device zone.
    static long utcDate(Calendar date) {
        Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utc.clear();
        utc.set(date.get(Calendar.YEAR), date.get(Calendar.MONTH), date.get(Calendar.DAY_OF_MONTH));
        return utc.getTimeInMillis();
    }

    static List<PhoneCalendar.Event> eventsOn(Calendar date, List<PhoneCalendar.Event> items) {
        List<PhoneCalendar.Event> matches = new ArrayList<>();
        Calendar next = (Calendar) date.clone();
        next.add(Calendar.DAY_OF_MONTH, 1);
        long localStart = date.getTimeInMillis(), localEnd = next.getTimeInMillis();
        long utcStart = utcDate(date), utcEnd = utcDate(next);
        for (PhoneCalendar.Event event : items) {
            long start = event.allDay ? utcStart : localStart;
            long end = event.allDay ? utcEnd : localEnd;
            if (event.start < end && (event.end > start || event.start == start)) {
                matches.add(event);
            }
        }
        return matches;
    }

    private final class Day extends AppCompatTextView {
        final Calendar date;
        final List<PhoneCalendar.Event> events;
        final LinkedHashSet<Integer> dots = new LinkedHashSet<>();
        final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        final boolean current;
        final android.text.TextPaint caption = new android.text.TextPaint(Paint.ANTI_ALIAS_FLAG);

        Day(Context context, Calendar date, List<PhoneCalendar.Event> items) {
            super(context);
            this.date = date;
            events = eventsOn(date, items);
            current = today.get(Calendar.YEAR) == date.get(Calendar.YEAR)
                    && today.get(Calendar.DAY_OF_YEAR) == date.get(Calendar.DAY_OF_YEAR);
            for (PhoneCalendar.Event event : events) {
                if (dots.size() < 3) {
                    dots.add(event.color);
                }
            }
            setText(String.valueOf(date.get(Calendar.DAY_OF_MONTH)));
            caption.setTextSize(dp(11));
            setTextSize(15);
            setGravity(Gravity.CENTER);
            setPadding(0, 0, 0, dp(mode.height - 36));
            String label = new SimpleDateFormat("EEEE, MMMM d, yyyy", Locale.getDefault()).format(date.getTime());
            setContentDescription(label + ", " + events.size() + (events.size() == 1 ? " event" : " events"));
            setOnClickListener(v -> select(this));
        }

        @Override
        public void setSelected(boolean selected) {
            super.setSelected(selected);
            setTextColor(selected ? 0xffffffff : current ? accent : ink);
            setTypeface(selected || current ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float center = getWidth() / 2f;
            if (isSelected() || current || isPressed()) {
                paint.setColor(accent);
                paint.setStyle(isSelected() ? Paint.Style.FILL : Paint.Style.STROKE);
                paint.setStrokeWidth(dp(2));
                canvas.drawCircle(center, dp(18), Math.min(center - dp(2), dp(17)), paint);
            }
            super.onDraw(canvas);
            paint.setStyle(Paint.Style.FILL);
            if (mode == Mode.STACKED) {
                for (int i = 0; i < Math.min(3, events.size()); i++) {
                    float top = dp(38 + i * 6);
                    paint.setColor(events.get(i).color);
                    canvas.drawRoundRect(dp(5), top, getWidth() - dp(5), top + dp(4), dp(2), dp(2), paint);
                }
                return;
            }
            if (mode == Mode.DETAILS) {
                for (int i = 0; i < Math.min(2, events.size()); i++) {
                    PhoneCalendar.Event event = events.get(i);
                    String title = android.text.TextUtils.isEmpty(event.title) ? "Untitled" : event.title;
                    if (i == 1 && events.size() > 2) {
                        title = "+" + (events.size() - 1);
                    }
                    float top = dp(38 + i * 20);
                    paint.setColor(event.color);
                    paint.setAlpha(50);
                    canvas.drawRoundRect(dp(1), top, getWidth() - dp(1), top + dp(18), dp(5), dp(5), paint);
                    paint.setColor(event.color);
                    canvas.drawRoundRect(dp(2), top + dp(3), dp(5), top + dp(15), dp(2), dp(2), paint);
                    caption.setColor(ink);
                    CharSequence label = android.text.TextUtils.ellipsize(title, caption,
                            Math.max(0, getWidth() - dp(10)), android.text.TextUtils.TruncateAt.END);
                    canvas.drawText(label, 0, label.length(), dp(7), top + dp(13), caption);
                }
                return;
            }
            float x = center - (dots.size() - 1) * dp(3);
            for (int color : dots) {
                paint.setColor(color);
                canvas.drawCircle(x, getHeight() - dp(4), dp(2), paint);
                x += dp(6);
            }
        }
    }
}
