package com.classifiedads.mobile.capacitor;

import com.classifiedads.contacts.PhoneContacts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PhoneContacts")
public class PhoneContactsPlugin extends Plugin {
    @PluginMethod
    public void execute(PluginCall call) {
        getBridge().execute(() -> {
            try {
                JSObject result = new JSObject();
                result.put("json", PhoneContacts.execute(getActivity(), call.getString("json")));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not complete the request.");
            }
        });
    }
}
