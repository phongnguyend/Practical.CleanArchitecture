import { Link } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Playgrounds() {
  return (
    <>
      <h1 className="mb-0">Playgrounds</h1>
      <Link className="btn btn-secondary" to="/admin/playgrounds/notification">
        <ActionIcon action="notification" /> Notifications
      </Link>
      <Link className="btn btn-secondary" to="/admin/playgrounds/crashlytics">
        <ActionIcon action="bug" /> Crashlytics
      </Link>
      <Link className="btn btn-secondary" to="/admin/playgrounds/sentry">
        <ActionIcon action="sentry" /> Sentry
      </Link>
    </>
  );
}
