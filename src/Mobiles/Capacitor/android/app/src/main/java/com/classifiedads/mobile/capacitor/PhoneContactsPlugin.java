package com.classifiedads.mobile.capacitor;

import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import com.classifiedads.contacts.ContactsPanel;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PhoneContacts")
public class PhoneContactsPlugin extends Plugin {
    private ContactsPanel contacts;
    private View panel;
    private boolean dark;

    @PluginMethod
    public void layout(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            FrameLayout host = getActivity().findViewById(android.R.id.content);
            boolean next = call.getBoolean("dark", false);
            if (panel == null || dark != next) {
                removePanel();
                dark = next;
                contacts = new ContactsPanel(getActivity(), dark, () -> {
                    JSObject state = new JSObject();
                    state.put("writable", contacts.canAdd());
                    notifyListeners("availability", state);
                });
                panel = contacts.getPanelView();
                host.addView(panel);
            }
            int[] web = new int[2];
            int[] parent = new int[2];
            bridge.getWebView().getLocationInWindow(web);
            host.getLocationInWindow(parent);
            float density = host.getResources().getDisplayMetrics().density;
            FrameLayout.LayoutParams bounds = new FrameLayout.LayoutParams(
                    Math.round(call.getFloat("width", 0f) * density),
                    Math.round(call.getFloat("height", 0f) * density));
            bounds.leftMargin = web[0] - parent[0] + Math.round(call.getFloat("x", 0f) * density);
            bounds.topMargin = web[1] - parent[1] + Math.round(call.getFloat("y", 0f) * density);
            panel.setLayoutParams(bounds);
            panel.setVisibility(call.getBoolean("hidden", false) ? View.INVISIBLE : View.VISIBLE);
            call.resolve();
        });
    }

    @PluginMethod
    public void refresh(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (contacts != null) {
                contacts.reload();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void addContact(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (contacts != null) {
                contacts.addContact();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void close(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            removePanel();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        removePanel();
    }

    private void removePanel() {
        if (panel != null && panel.getParent() instanceof ViewGroup parent) {
            parent.removeView(panel);
        }
        panel = null;
        contacts = null;
    }
}
