import { Link } from "react-router-dom";
import NotificationPlaygrounds from "./NotificationPlaygrounds";
import CrashlyticsPlayground from "./CrashlyticsPlayground";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Admin({ view = "admin" }: { view?: "admin" | "playgrounds" | "mobilepush" | "webpush" | "email" | "sms" | "crashlytics" }) {
  const channel = view === "webpush" || view === "mobilepush" || view === "email" || view === "sms";
  return <section className="card"><div className="card-body">
    <nav aria-label="Admin sections" className="nav nav-tabs mb-3">
      <Link to="/admin/playgrounds" className={`nav-link${view !== "admin" ? " active" : ""}`} aria-current={view !== "admin" ? "page" : undefined}><ActionIcon action="settings" />Playgrounds</Link>
    </nav>
    {view !== "admin" && <nav aria-label="Playground channels" className="nav nav-tabs mb-3 flex-wrap">
      {([['webpush', 'web-push', 'Web Push'], ['mobilepush', 'mobile-push', 'Mobile Push'], ['email', 'email', 'Email'], ['sms', 'sms', 'SMS'], ['crashlytics', 'crashlytics', 'Crashlytics']] as const).map(([value, path, label]) =>
        <Link key={value} style={{ flex: "0 0 50%" }} to={`/admin/playgrounds/${path}`} className={`nav-link${view === value ? " active" : ""}`} aria-current={view === value ? "page" : undefined}><ActionIcon action="notification" />{label}</Link>)}
    </nav>}
    {view === "crashlytics" ? <CrashlyticsPlayground /> : channel ? <NotificationPlaygrounds key={view} channel={view} /> : <>
      <h1>{view === "admin" ? "Admin" : "Playgrounds"}</h1>
      <p>{view === "admin" ? "Administration tools and integration playgrounds." : "Choose a notification playground to inspect its queue and compose a message."}</p>
    </>}
  </div></section>;
}
