import { useEffect, useRef, useState } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import type { AxiosInstance } from "axios";

export default function BrowserNotifications({ client }: { client: AxiosInstance }) {
  const [status, setStatus] = useState("Loading browser notification settings...");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const browserModule = useRef<typeof import("../../web-push") | null>(null);
  useEffect(() => {
    let active = true;
    void Promise.all([client.get("webpush/status"), import("../../web-push")]).then(async ([response, browser]) => {
      const message = response.data.enabled ? await browser.prepare() : "Browser push delivery is disabled. Configure the VAPID provider to enable it.";
      if (active) {
        browserModule.current = browser;
        setKey(response.data.enabled && browser.supported() && Notification.permission !== "denied" ? response.data.publicKey : "");
        setStatus(message);
      }
    }).catch((error: unknown) => {
      if (active) {
        setStatus(error instanceof Error ? `Unable to load browser notification settings. ${error.message}` : "Unable to load browser notification settings.");
      }
    });
    return () => {
      active = false;
    };
  }, [client]);
  async function change(enable: boolean) {
    setBusy(true);
    try {
      const browser = browserModule.current;
      if (!browser) {
        throw new Error("Browser notification settings are still loading. Please try again.");
      }
      if (enable) {
        const subscription = await browser.subscribe(key);
        try {
          const response = await client.post<{ id: string }>("webpush/subscriptions", subscription);
          browser.saveRegistration(response.data.id);
        } catch (error) {
          await browser.stopBrowserPush();
          throw error;
        }
      } else {
        const id = await browser.stopBrowserPush();
        if (id) {
          await client.delete(`webpush/subscriptions/${id}`);
        }
      }
      setStatus(await browser.prepare());
    } catch (error) {
      setStatus(error instanceof Error ? `Could not update browser notifications. ${error.message}` : "Could not update browser notifications.");
    } finally {
      setBusy(false);
    }
  }
  return <section aria-label="Browser notifications" className="border-bottom pb-3 mb-3">
    <h2 className="h5">Browser notifications</h2><p role="status">{status}</p>
    <div className="d-flex flex-wrap gap-2">
      <button type="button" className="btn btn-primary" disabled={busy || !key} onClick={() => void change(true)}><ActionIcon action="notification" />Enable notifications</button>
      <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => void change(false)}><ActionIcon action="delete" />Disable notifications</button>
    </div>
  </section>;
}
