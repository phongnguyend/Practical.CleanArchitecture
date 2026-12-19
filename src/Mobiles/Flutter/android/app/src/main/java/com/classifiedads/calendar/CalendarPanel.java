package com.classifiedads.calendar;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.pm.PackageManager;
import android.view.ContextThemeWrapper;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.format.DateFormat;
import android.view.Gravity;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class CalendarPanel extends ContextThemeWrapper {
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private final List<PhoneCalendar.Source> writable = new ArrayList<>();
    private LinearLayout content;
    private int ink, surface;
    private boolean busy;
    private int generation;

    private final Calendar selected = Calendar.getInstance();
    private LinearLayout agenda;
    private final Runnable availabilityChanged;
    private int muted, accent, tint;
    private static final int BRAND = 0xff4f46e5;

    private final Activity activity;
    private final FrameLayout frame;

    public View getPanelView() {
        return frame;
    }

    public boolean canAdd() {
        return !writable.isEmpty();
    }

    public void addEvent() {
        if (canAdd() && !busy) {
            edit(null);
        }
    }

    public CalendarPanel(Activity activity, boolean dark, Runnable availabilityChanged) {
        super(activity, dark ? android.R.style.Theme_Material_NoActionBar : android.R.style.Theme_Material_Light_NoActionBar);
        this.activity = activity;
        this.availabilityChanged = availabilityChanged;
        ink = dark ? 0xfff1f5f9 : 0xff17233b;
        surface = dark ? 0xff1e293b : 0xffffffff;
        muted = dark ? 0xffbdc9dc : 0xff586a83;
        accent = dark ? 0xff8077f8 : BRAND;
        tint = dark ? 0xff343459 : 0xffeeedff;
        midnight(selected);
        frame = new FrameLayout(this) {
            @Override
            protected void onAttachedToWindow() {
                super.onAttachedToWindow();
                if (!busy) {
                    refresh();
                }
            }

            @Override
            public void onWindowFocusChanged(boolean focused) {
                super.onWindowFocusChanged(focused);
                if (focused && !busy && awaitingPermission) {
                    awaitingPermission = false;
                    refresh();
                }
            }

            @Override
            protected void onDetachedFromWindow() {
                generation++;
                super.onDetachedFromWindow();
            }
        };
        ScrollView scroll = new ScrollView(this);
        content = column();
        // Keep the final agenda item reachable above the floating Add event button.
        scroll.setClipToPadding(false);
        scroll.setPadding(0, 0, 0, dp(80));
        scroll.addView(content);
        frame.addView(scroll);
    }

    private boolean awaitingPermission;
    private MonthGrid.Mode mode = MonthGrid.Mode.DETAILS;

    private void icon(LinearLayout parent, String label, String name, Runnable action) {
        ImageButton button = new ImageButton(this);
        button.setImageDrawable(new CalendarIcon(name, ink, dp(21)));
        button.setContentDescription(label);
        button.setBackground(background(surface));
        button.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(dp(44), dp(44));
        params.setMarginStart(parent.getChildCount() == 0 ? 0 : dp(6));
        parent.addView(button, params);
    }

    private boolean permitted() {
        return checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED
                && checkSelfPermission(Manifest.permission.WRITE_CALENDAR) == PackageManager.PERMISSION_GRANTED;
    }

    public void reload() {
        if (!busy) {
            refresh();
        }
    }

    private void refresh() {
        int request = ++generation;
        content.removeAllViews();

        if (!permitted()) {
            writable.clear();
            availabilityChanged.run();
            text(content, "Allow access to view and manage events on this phone. Changes may sync to your calendar account.", 16);
            button(content, "Allow calendar access", () -> {
                awaitingPermission = true;
                activity.requestPermissions(new String[]{Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR}, 31416);
            });
            button(content, "Open app settings", () -> {
                awaitingPermission = true;
                startActivity(new android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        android.net.Uri.parse("package:" + getPackageName())));
            });
            return;
        }
        TextView status = text(content, "Loading events...", 15);
        Calendar first = (Calendar) selected.clone();
        first.set(Calendar.DAY_OF_MONTH, 1);
        Calendar end = (Calendar) first.clone();
        end.add(Calendar.MONTH, 1);
        long from = Math.min(first.getTimeInMillis(), MonthGrid.utcDate(first));
        long until = Math.max(end.getTimeInMillis(), MonthGrid.utcDate(end));
        WORKER.execute(() -> {
            try {
                PhoneCalendar data = new PhoneCalendar(getContentResolver(), from, until);
                activity.runOnUiThread(() -> {
                    if (frame.isAttachedToWindow() && !activity.isDestroyed() && request == generation) {
                        content.removeView(status);
                        render(data);
                    }
                });
            } catch (RuntimeException error) {
                activity.runOnUiThread(() -> {
                    if (frame.isAttachedToWindow() && !activity.isDestroyed() && request == generation) {
                        writable.clear();
                        availabilityChanged.run();
                        status.setText("Could not read calendars. Check calendar access and try again.");
                    }
                });
            }
        });
    }

    private void move(int offset) {
        if (offset == 0) {
            selected.setTimeInMillis(System.currentTimeMillis());
            midnight(selected);
        } else {
            selected.add(Calendar.MONTH, offset);
        }
        refresh();
    }

    private void render(PhoneCalendar data) {
        writable.clear();
        for (PhoneCalendar.Source source : data.sources.values()) {
            if (source.writable) {
                writable.add(source);
            }
        }
        availabilityChanged.run();
        LinearLayout panel = column();
        panel.setBackground(background(surface));
        panel.setPadding(dp(8), 0, dp(8), dp(8));
        add(content, panel);
        LinearLayout nav = row(panel);
        nav.setPadding(dp(6), 0, 0, dp(6));
        TextView month = text(nav, format(selected, "MMMM yyyy"), 18);
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            month.setMaxLines(1);
            month.setAutoSizeTextTypeUniformWithConfiguration(12, 18, 1, android.util.TypedValue.COMPLEX_UNIT_SP);
        }
        month.setOnClickListener(v -> new DatePickerDialog(this, (picker, year, index, day) -> {
            selected.set(year, index, day);
            refresh();
        }, selected.get(Calendar.YEAR), selected.get(Calendar.MONTH), selected.get(Calendar.DAY_OF_MONTH)).show());
        Button today = button(nav, "Today", () -> move(0));
        today.setMinWidth(0);
        today.setMinimumWidth(0);
        today.setMinHeight(dp(44));
        today.setTextSize(14);
        today.setTextColor(ink);
        today.setBackground(background(tint));
        today.setPadding(dp(9), 0, dp(9), 0);
        today.setLayoutParams(new LinearLayout.LayoutParams(-2, -2));
        icon(nav, "Previous month", "previous", () -> move(-1));
        icon(nav, "Next month", "next", () -> move(1));
        ImageButton views = new ImageButton(this);
        views.setContentDescription("Calendar view");
        views.setImageDrawable(new CalendarIcon(mode.label, accent, dp(22)));
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            views.setTooltipText("Calendar view: " + mode.label);
        }
        views.setBackground(background(tint));
        views.setOnClickListener(v -> chooseView(views, data));
        nav.addView(views, new LinearLayout.LayoutParams(dp(44), dp(44)));
        agenda = column();
        if (mode == MonthGrid.Mode.LIST) {
            showMonth(data.events);
        } else {
            panel.addView(new MonthGrid(this, selected, data.events, accent, ink, muted, mode, this::showDay));
        }
        add(content, agenda);
        if (writable.isEmpty()) {
            text(content, "No writable calendar. Add or enable a calendar account on this phone, then refresh.", 15).setTextColor(muted);
        }
    }

    private void chooseView(View anchor, PhoneCalendar data) {
        android.widget.PopupMenu popup = new android.widget.PopupMenu(this, anchor);
        for (MonthGrid.Mode option : MonthGrid.Mode.values()) {
            popup.getMenu().add(1, option.ordinal(), option.ordinal(), option.label).setChecked(option == mode);
        }
        popup.getMenu().setGroupCheckable(1, true, true);
        popup.setOnMenuItemClickListener(item -> {
            mode = MonthGrid.Mode.values()[item.getItemId()];
            content.removeAllViews();
            render(data);
            return true;
        });
        popup.show();
    }

    private void showMonth(List<PhoneCalendar.Event> events) {
        Calendar day = (Calendar) selected.clone();
        day.set(Calendar.DAY_OF_MONTH, 1);
        int month = day.get(Calendar.MONTH);
        while (day.get(Calendar.MONTH) == month) {
            List<PhoneCalendar.Event> items = MonthGrid.eventsOn(day, events);
            if (!items.isEmpty()) {
                appendDay(day, items);
            }
            day.add(Calendar.DAY_OF_MONTH, 1);
        }
        if (agenda.getChildCount() == 0) {
            text(agenda, "No events this month", 16).setTextColor(muted);
        }
    }

    private void showDay(Calendar date, List<PhoneCalendar.Event> events) {
        selected.setTimeInMillis(date.getTimeInMillis());
        agenda.removeAllViews();
        appendDay(date, events);
    }

    private void appendDay(Calendar date, List<PhoneCalendar.Event> events) {
        LinearLayout header = row(agenda);
        text(header, format(date, "EEEE, MMM d"), 19);
        TextView count = text(header, events.size() + (events.size() == 1 ? " event" : " events"), 13);
        count.setTextColor(muted);
        count.setLayoutParams(new LinearLayout.LayoutParams(-2, -2));
        if (events.isEmpty()) {
            TextView empty = text(agenda, "No events scheduled", 15);
            empty.setGravity(Gravity.CENTER);
            empty.setBackground(background(surface));
            empty.setPadding(dp(12), dp(22), dp(12), dp(22));
            empty.setTextColor(muted);
            empty.setCompoundDrawablesWithIntrinsicBounds(null, new CalendarIcon("calendar", accent, dp(28)), null, null);
            empty.setCompoundDrawablePadding(dp(10));
            return;
        }
        for (PhoneCalendar.Event event : events) {
            LinearLayout card = row(agenda);
            card.setPadding(dp(14), dp(4), dp(12), dp(14));
            card.setBackground(background(surface));
            View stripe = new View(this);
            GradientDrawable color = new GradientDrawable();
            color.setColor(event.color);
            color.setCornerRadius(dp(3));
            stripe.setBackground(color);
            LinearLayout.LayoutParams bar = new LinearLayout.LayoutParams(dp(4), -1);
            bar.topMargin = dp(10);
            card.addView(stripe, bar);
            LinearLayout info = column();
            add(card, info);
            text(info, eventTime(event), 14).setTextColor(muted);
            text(info, displayTitle(event), 18);
            text(info, event.source.name + (android.text.TextUtils.isEmpty(event.location) ? "" : "  \u00b7  " + event.location), 14)
                    .setTextColor(muted);
            ImageView arrow = new ImageView(this);
            arrow.setImageDrawable(new CalendarIcon("next", muted, dp(18)));
            card.addView(arrow);
            card.setFocusable(true);
            card.setOnClickListener(v -> details(event));
        }
    }

    private String eventTime(PhoneCalendar.Event event) {
        Calendar start = instant(event.start, event.allDay);
        Calendar end = instant(event.end, event.allDay);
        if (event.allDay) {
            end.add(Calendar.DAY_OF_MONTH, -1);
        }
        boolean sameDay = start.get(Calendar.YEAR) == end.get(Calendar.YEAR)
                && start.get(Calendar.DAY_OF_YEAR) == end.get(Calendar.DAY_OF_YEAR);
        if (event.allDay && sameDay) {
            return "All day";
        }
        String clock = DateFormat.is24HourFormat(this) ? "HH:mm" : "h:mm a";
        String pattern = event.allDay ? "MMM d" : sameDay ? clock : "MMM d, " + clock;
        return format(start, pattern) + " - " + format(end, pattern) + (event.allDay ? "  \u00b7  All day" : "");
    }

    private void details(PhoneCalendar.Event event) {
        LinearLayout body = column();
        body.setPadding(dp(22), dp(8), dp(22), dp(20));
        text(body, displayTitle(event), 22);
        text(body, format(instant(event.start, event.allDay), "EEEE, MMMM d, yyyy"), 16);
        text(body, eventTime(event), 16).setTextColor(muted);
        text(body, event.source.name, 16);
        if (!android.text.TextUtils.isEmpty(event.location)) {
            text(body, event.location, 16).setTextColor(muted);
        }
        ScrollView scroll = new ScrollView(this);
        scroll.addView(body);
        AlertDialog dialog = new AlertDialog.Builder(this).setView(scroll).create();
        if (event.recurring || !event.source.writable) {
            text(body, event.recurring ? "Recurring event (read only)" : "Read only", 14).setTextColor(muted);
        } else {
            LinearLayout actions = row(body);
            primary(button(actions, "Edit", () -> {
                dialog.dismiss();
                edit(event);
            }));
            Button delete = button(actions, "Delete", () -> {
                AlertDialog confirmation = new AlertDialog.Builder(this)
                        .setTitle("Delete event?")
                        .setMessage("Remove \"" + displayTitle(event) + "\" from " + event.source.name + "?")
                        .setNegativeButton("Cancel", null)
                        .setPositiveButton("Delete", (prompt, which) -> {
                            dialog.dismiss();
                            write(() -> PhoneCalendar.delete(getContentResolver(), event), null, null);
                        }).create();
                showDialog(confirmation);
                danger(confirmation.getButton(AlertDialog.BUTTON_POSITIVE));
            });
            danger(delete);
        }
        button(body, "Close", dialog::dismiss);
        showDialog(dialog);
    }

    private void danger(Button delete) {
        delete.setTextColor(0xffb91c1c);
        delete.setBackground(background(0xfffee2e2));
    }

    private void showDialog(AlertDialog dialog) {
        dialog.show();
        for (int id : new int[]{ AlertDialog.BUTTON_POSITIVE, AlertDialog.BUTTON_NEGATIVE }) {
            Button action = dialog.getButton(id);
            if (action != null) {
                action.setAllCaps(false);
                action.setTextColor(ink);
                action.setPadding(dp(18), dp(8), dp(18), dp(8));
                action.setMinHeight(dp(46));
            }
        }
        dialog.getWindow().setBackgroundDrawable(background(surface));
        dialog.getWindow().setLayout(Math.min(dp(520), getResources().getDisplayMetrics().widthPixels - dp(32)), -2);
    }

    private String displayTitle(PhoneCalendar.Event event) {
        return android.text.TextUtils.isEmpty(event.title) ? "Untitled event" : event.title;
    }

    private void edit(PhoneCalendar.Event event) {
        boolean wasAllDay = event != null && event.allDay;
        Calendar from = (Calendar) selected.clone();
        Calendar now = Calendar.getInstance();
        int hour = 9;
        if (from.get(Calendar.YEAR) == now.get(Calendar.YEAR)
                && from.get(Calendar.DAY_OF_YEAR) == now.get(Calendar.DAY_OF_YEAR)) {
            hour = Math.min(23, now.get(Calendar.HOUR_OF_DAY) + 1);
        }
        from.set(Calendar.HOUR_OF_DAY, hour);
        Calendar until = (Calendar) from.clone();
        until.add(Calendar.HOUR_OF_DAY, 1);
        if (event != null) {
            if (wasAllDay) {
                Calendar first = instant(event.start, true);
                Calendar last = instant(event.end - 1, true);
                from.set(first.get(Calendar.YEAR), first.get(Calendar.MONTH), first.get(Calendar.DAY_OF_MONTH), 9, 0);
                until.set(last.get(Calendar.YEAR), last.get(Calendar.MONTH), last.get(Calendar.DAY_OF_MONTH), 10, 0);
            } else {
                from.setTimeInMillis(event.start);
                until.setTimeInMillis(event.end);
            }
        }
        ScrollView scroll = new ScrollView(this);
        LinearLayout form = column();
        form.setPadding(dp(20), dp(8), dp(20), dp(12));
        scroll.addView(form);
        text(form, event == null ? "Add event" : "Edit event", 22);
        EditText title = field(form, "Title", event == null ? "" : event.title);
        EditText location = field(form, "Location", event == null ? "" : event.location);
        Spinner source = new Spinner(this);
        text(form, "Calendar", 14).setTextColor(muted);
        if (event == null) {
            source.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, writable));
            source.setMinimumHeight(dp(48));
            source.setContentDescription("Calendar");
            add(form, source);
        } else {
            text(form, event.source.name, 16);
        }
        Switch allDay = new Switch(this);
        allDay.setText("All day");
        allDay.setTextSize(16);
        allDay.setTextColor(ink);
        allDay.setMinHeight(dp(44));
        allDay.setChecked(wasAllDay);
        add(form, allDay);
        LinearLayout dates = column();
        form.addView(dates);
        Runnable renderDates = () -> {
            dates.removeAllViews();
            date(dates, "Starts", from, allDay.isChecked());
            date(dates, "Ends", until, allDay.isChecked());
        };
        renderDates.run();
        allDay.setOnCheckedChangeListener((view, checked) -> renderDates.run());
        TextView error = text(form, "", 14);
        error.setTextColor(0xffdc2626);
        error.setVisibility(View.GONE);
        AlertDialog dialog = new AlertDialog.Builder(this).setView(scroll)
                .setNegativeButton("Cancel", null).setPositiveButton("Save", null).create();
        showDialog(dialog);
        Button save = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        primary(save);
        save.setOnClickListener(v -> {
            String name = title.getText().toString().trim();
            if (name.isEmpty()) {
                title.setError("Title is required.");
                return;
            }
            boolean fullDay = allDay.isChecked();
            long begin = fullDay ? MonthGrid.utcDate(from) : from.getTimeInMillis();
            // The end date displayed in an all-day form is inclusive.
            long end = fullDay ? MonthGrid.utcDate(until) + 86400000L : until.getTimeInMillis();
            if (begin >= end) {
                error.setText(fullDay ? "End date must not precede start." : "End must be after start.");
                error.setVisibility(View.VISIBLE);
                return;
            }
            PhoneCalendar.Source calendar = event == null ? (PhoneCalendar.Source) source.getSelectedItem() : event.source;
            String place = location.getText().toString().trim();
            write(() -> PhoneCalendar.save(getContentResolver(), event, calendar, name, place,
                    begin, end, fullDay), dialog, (Calendar) from.clone());
        });
    }

    private void write(Runnable operation, AlertDialog editor, Calendar savedDate) {
        if (busy) {
            return;
        }
        busy = true;
        WORKER.execute(() -> {
            try {
                operation.run();
                activity.runOnUiThread(() -> {
                    busy = false;
                    if (frame.isAttachedToWindow() && !activity.isDestroyed()) {
                        if (editor != null) {
                            editor.dismiss();
                            selected.setTimeInMillis(savedDate.getTimeInMillis());
                            midnight(selected);
                        }
                        refresh();
                    }
                });
            } catch (RuntimeException error) {
                activity.runOnUiThread(() -> {
                    busy = false;
                    Toast.makeText(this, "Could not change event. Refresh and check calendar access.", Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void date(LinearLayout form, String label, Calendar value, boolean allDay) {
        text(form, label, 15);
        LinearLayout buttons = row(form);
        String pattern = "MMM d, yyyy";
        Button day = button(buttons, format(value, pattern), null);
        day.setOnClickListener(v -> new DatePickerDialog(this, (picker, year, month, date) -> {
            value.set(year, month, date);
            day.setText(format(value, pattern));
        }, value.get(Calendar.YEAR), value.get(Calendar.MONTH), value.get(Calendar.DAY_OF_MONTH)).show());
        if (!allDay) {
            String clock = DateFormat.is24HourFormat(this) ? "HH:mm" : "h:mm a";
            Button time = button(buttons, format(value, clock), null);
            time.setOnClickListener(v -> new TimePickerDialog(this, (picker, hour, minute) -> {
                value.set(Calendar.HOUR_OF_DAY, hour);
                value.set(Calendar.MINUTE, minute);
                time.setText(format(value, clock));
            }, value.get(Calendar.HOUR_OF_DAY), value.get(Calendar.MINUTE), DateFormat.is24HourFormat(this)).show());
        }
    }

    private static Calendar instant(long millis, boolean allDay) {
        Calendar result = Calendar.getInstance(allDay ? TimeZone.getTimeZone("UTC") : TimeZone.getDefault());
        result.setTimeInMillis(millis);
        return result;
    }

    private static void midnight(Calendar date) {
        date.set(Calendar.HOUR_OF_DAY, 0);
        date.set(Calendar.MINUTE, 0);
        date.set(Calendar.SECOND, 0);
        date.set(Calendar.MILLISECOND, 0);
    }

    private String format(Calendar date, String pattern) {
        SimpleDateFormat formatter = new SimpleDateFormat(pattern, Locale.getDefault());
        formatter.setTimeZone(date.getTimeZone());
        return formatter.format(date.getTime());
    }

    private int dp(int units) {
        return Math.round(units * getResources().getDisplayMetrics().density);
    }

    private LinearLayout column() {
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        return column;
    }

    private LinearLayout row(LinearLayout parent) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        add(parent, row);
        return row;
    }

    private void add(LinearLayout parent, View child) {
        boolean horizontal = parent.getOrientation() == LinearLayout.HORIZONTAL;
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(horizontal ? 0 : -1, -2, horizontal ? 1 : 0);
        if (horizontal && parent.getChildCount() > 0) {
            params.setMarginStart(dp(10));
        }
        params.topMargin = horizontal || (parent == content && parent.getChildCount() == 0) ? 0 : dp(12);
        parent.addView(child, params);
    }

    private TextView text(LinearLayout parent, String label, int size) {
        TextView text = new TextView(this);
        text.setText(label);
        text.setTextColor(ink);
        text.setTextSize(size);
        if (size >= 18) {
            text.setTypeface(Typeface.DEFAULT_BOLD);
        }
        add(parent, text);
        return text;
    }

    private EditText field(LinearLayout parent, String hint, String value) {
        EditText field = new EditText(this);
        field.setBackground(background(surface));
        field.setTextColor(ink);
        field.setHintTextColor(muted);
        field.setPadding(dp(14), dp(12), dp(14), dp(12));
        field.setMinHeight(dp(50));
        field.setHint(hint);
        field.setTextSize(16);
        field.setContentDescription(hint);
        field.setText(value);
        field.setSingleLine();
        add(parent, field);
        return field;
    }

    private GradientDrawable background(int color) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(12));
        shape.setStroke(dp(1), 0x407c8ca8);
        return shape;
    }

    private void primary(Button button) {
        button.setBackground(background(BRAND));
        button.setTextColor(0xffffffff);
    }

    private Button button(LinearLayout parent, String title, Runnable action) {
        Button button = actionButton(title, action);
        add(parent, button);
        return button;
    }

    private Button actionButton(String title, Runnable action) {
        Button button = new Button(this);
        button.setAllCaps(false);
        button.setMinimumWidth(0);
        button.setText(title);
        button.setTextColor(ink);
        button.setTextSize(15);
        button.setMinHeight(dp(48));
        button.setPadding(dp(6), dp(8), dp(6), dp(8));
        button.setBackground(background(surface));
        if (action != null) {
            button.setOnClickListener(v -> action.run());
        }
        return button;
    }
}
