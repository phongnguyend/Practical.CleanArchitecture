import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { useEffect, useState } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import ScreenHeader from "../../components/PageHeader/ScreenHeader";

const contacts = registerPlugin<{
  layout(options: { x: number; y: number; width: number; height: number; dark: boolean; hidden: boolean }): Promise<void>;
  close(): Promise<void>;
  refresh(): Promise<void>;
  addContact(): Promise<void>;
  addListener(event: "availability", listener: (state: { writable: boolean }) => void): Promise<PluginListenerHandle>;
}>("PhoneContacts");

export default function Contacts() {
  const [writable, setWritable] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const body = document.querySelector(".contacts-body");
    if (!body) {
      return;
    }
    let active = true;
    let last = "";
    const layout = () => {
      const { x, y, width, height } = body.getBoundingClientRect();
      const hidden = !!document.querySelector('.drawer-layer, .theme-switcher[data-open="true"], [role="dialog"]');
      const dark = document.documentElement.dataset.bsTheme === "dark";
      const options = { x, y, width, height, dark, hidden };
      const key = JSON.stringify(options);
      if (active && key !== last) {
        last = key;
        void contacts.layout(options).catch(() => setError(true));
      }
    };
    const resize = new ResizeObserver(layout);
    resize.observe(body);
    const changes = new MutationObserver(layout);
    changes.observe(document.documentElement, {
      subtree: true, childList: true, attributeFilter: ["data-bs-theme", "data-open"],
    });
    const listener = contacts.addListener("availability", state => setWritable(state.writable))
      .catch(() => undefined);
    layout();
    return () => {
      active = false;
      changes.disconnect();
      resize.disconnect();
      void listener.then(handle => handle?.remove());
      void contacts.close().catch(() => undefined);
    };
  }, []);
  return (
    <>
      <ScreenHeader title="Contacts" onRefresh={() => contacts.refresh().catch(() => setError(true))} />
      {writable && (
        <div className="floating-create">
          <button type="button" className="btn btn-primary" onClick={() => void contacts.addContact().catch(() => setError(true))}>
            <ActionIcon action="add" /> Add contact
          </button>
        </div>
      )}
      {error && <p role="alert">Open Contacts in the Android or iOS app.</p>}
      <div className="contacts-body" />
    </>
  );
}
