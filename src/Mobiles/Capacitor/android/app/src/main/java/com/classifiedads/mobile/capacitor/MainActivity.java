package com.classifiedads.mobile.capacitor;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PhoneCalendarPlugin.class);
        registerPlugin(PhoneContactsPlugin.class);
        registerPlugin(PhoneMediaPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
