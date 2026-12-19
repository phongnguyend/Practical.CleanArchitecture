package com.classifiedads.mobile.capacitor;

import com.classifiedads.media.MediaActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PhoneMedia")
public class PhoneMediaPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            JSObject result = new JSObject();
            result.put("state", MediaActivity.execute(getActivity(), call.getString("tool")));
            call.resolve(result);
        });
    }
}
