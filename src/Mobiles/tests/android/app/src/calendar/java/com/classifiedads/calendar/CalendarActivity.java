package com.classifiedads.calendar;

import android.app.Activity;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;

public final class CalendarActivity extends Activity {
    private CalendarPanel panel;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        // Stand in for the app controls when testing the provider in isolation.
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        Button back = new Button(this);
        back.setText("Back");
        back.setContentDescription("Back to Playgrounds");
        back.setOnClickListener(view -> finish());
        content.addView(back);
        Button create = new Button(this);
        create.setText("Add event");
        create.setVisibility(View.GONE);
        content.addView(create);
        panel = new CalendarPanel(this, dark, () ->
                create.setVisibility(panel.canAdd() ? View.VISIBLE : View.GONE));
        create.setOnClickListener(view -> panel.addEvent());
        content.addView(panel.getPanelView(), new LinearLayout.LayoutParams(-1, 0, 1));
        content.setFitsSystemWindows(true);
        setContentView(content);
    }
}
