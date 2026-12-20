import { Link, Outlet, Route, Routes } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import CalendarPlayground from "./CalendarPlayground";
import LocationPlayground from "./LocationPlayground";
import MediaPlayground from "./MediaPlayground";
import ContactsPlayground from "./ContactsPlayground";
import Diagnostics from "./Diagnostics";
import Playgrounds from "./Playgrounds";
import NotificationPlaygrounds, { channels } from "./NotificationPlaygrounds";
import NotificationPlayground from "./NotificationPlayground";
import CrashlyticsPlayground from "./CrashlyticsPlayground";
import SentryPlayground from "./SentryPlayground";

export default function Admin() {
  return (
    <section className="card mobile-screen">
      <div className="card-body d-grid gap-3">
        <Routes>
          <Route index element={<AdminMenu />} />
          <Route element={<WithBackLink to="/admin" label="Admin" />}>
            <Route path="diagnostics" element={<Diagnostics />} />
            <Route path="playgrounds" element={<Playgrounds />} />
          </Route>
          <Route path="playgrounds" element={<WithBackLink to="/admin/playgrounds" label="Playgrounds" />}>
            <Route path="calendar" element={<CalendarPlayground />} />
            <Route path="location" element={<LocationPlayground />} />
            <Route path="media" element={<MediaPlayground />} />
            <Route path="contacts" element={<ContactsPlayground />} />
            <Route path="crashlytics" element={<CrashlyticsPlayground />} />
            <Route path="sentry" element={<SentryPlayground />} />
            <Route path="notification" element={<NotificationPlaygrounds />} />
          </Route>
          <Route path="playgrounds/notification" element={<WithBackLink to="/admin/playgrounds/notification" label="Notifications" />}>
            {channels.map(([path, channel]) => (
              <Route key={path} path={path} element={<NotificationPlayground key={channel} channel={channel} />} />
            ))}
          </Route>
        </Routes>
      </div>
    </section>
  );
}

function AdminMenu() {
  return (
    <>
      <h1 className="mb-0">Admin</h1>
      <Link className="btn btn-secondary" to="/admin/playgrounds">
        <ActionIcon action="settings" /> Playgrounds
      </Link>
      <Link className="btn btn-secondary" to="/admin/diagnostics">
        <ActionIcon action="bug" /> Diagnostics
      </Link>
    </>
  );
}

function WithBackLink({ to, label }: { to: string; label: string }) {
  return <Outlet context={{ to, label }} />;
}
