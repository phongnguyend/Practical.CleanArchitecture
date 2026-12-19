package com.classifiedads.mobile.capacitor;

import com.classifiedads.calendar.PhoneCalendar;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PhoneCalendar")
public class PhoneCalendarPlugin extends Plugin {
    @PluginMethod
    public void execute(PluginCall call) {
        getBridge().execute(() -> {
            try {
                JSObject result = new JSObject();
                result.put("json", PhoneCalendar.execute(getActivity(), call.getString("json")));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not complete the request.");
            }
        });
    }
}
