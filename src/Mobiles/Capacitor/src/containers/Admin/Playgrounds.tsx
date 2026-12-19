import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import { Link } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Playgrounds() {
  return (
    <>
      <ScreenHeader title="Playgrounds" />
      <Link className="btn btn-secondary" to="/admin/playgrounds/notification">
        <ActionIcon action="notification" /> Notifications
      </Link>
      <h2 className="h6 fw-semibold mt-2 mb-0">Device tools</h2>
      <Link className="btn btn-secondary" to="/admin/playgrounds/calendar">
        <ActionIcon action="calendar" /> Calendar
      </Link>
      <Link className="btn btn-secondary" to="/admin/playgrounds/contacts">
        <ActionIcon action="users" /> Contacts
      </Link>
      <Link className="btn btn-secondary" to="/admin/playgrounds/media">
        <ActionIcon action="media" /> Media
      </Link>
      <Link className="btn btn-secondary" to="/admin/playgrounds/location">
        <ActionIcon action="location" /> Location
      </Link>
      <h2 className="h6 fw-semibold mt-2 mb-0">Error reporting</h2>
      <Link className="btn btn-secondary" to="/admin/playgrounds/crashlytics">
        <ActionIcon action="bug" /> Crashlytics
      </Link>
      <Link className="btn btn-secondary" to="/admin/playgrounds/sentry">
        <ActionIcon action="sentry" /> Sentry
      </Link>
    </>
  );
}
