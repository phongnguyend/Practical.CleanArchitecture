import { Link } from "react-router-dom";
import NotificationPlaygrounds from "./NotificationPlaygrounds";
import CrashlyticsPlayground from "./CrashlyticsPlayground";
import SentryPlayground from "./SentryPlayground";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

const playgrounds = [
  ["notification/web-push", "Web Push", "notification"],
  ["notification/mobile-push", "Mobile Push", "notification"],
  ["notification/in-app", "In-App", "notification"],
  ["notification/email", "Email", "mail"],
  ["notification/sms", "SMS", "sms"],
  ["crashlytics", "Crashlytics", "bug"],
  ["sentry", "Sentry", "sentry"],
] as const;

export default function Admin({ view = "admin" }: { view?: "admin" | "playgrounds" | "mobilepush" | "webpush" | "inapp" | "email" | "sms" | "crashlytics" | "sentry" }) {
  const list = view === "playgrounds";
  return (
    <section className="card">
      <div className="card-body d-grid gap-3">
        {view !== "admin" && (
          <Link className="btn btn-secondary" to={list ? "/admin" : "/admin/playgrounds"} replace>
            <ActionIcon action="back" />
            {list ? "Back to Admin" : "Back to Playgrounds"}
          </Link>
        )}
        {view === "admin" ? (
          <>
            <h1 className="mb-0">Admin</h1>
            <Link className="btn btn-secondary" to="/admin/playgrounds">
              <ActionIcon action="settings" /> Playgrounds
            </Link>
          </>
        ) : view === "playgrounds" ? (
          <>
            <h1 className="mb-0">Playgrounds</h1>
            {playgrounds.map(([path, label, icon]) => (
              <Link key={path} className="btn btn-secondary" to={`/admin/playgrounds/${path}`}>
                <ActionIcon action={icon} /> {label}
              </Link>
            ))}
          </>
        ) : view === "crashlytics" ? <CrashlyticsPlayground /> :
          view === "sentry" ? <SentryPlayground /> :
          <NotificationPlaygrounds key={view} channel={view} />}
      </div>
    </section>
  );
}
