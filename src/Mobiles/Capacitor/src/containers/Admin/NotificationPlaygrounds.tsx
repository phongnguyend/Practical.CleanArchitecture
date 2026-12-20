import { Fragment } from "react";
import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import { Link } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export const channels = [
  ["web-push", "webpush", "Web Push", "notification"],
  ["mobile-push", "mobilepush", "Mobile Push", "notification"],
  ["in-app", "inapp", "In-App", "notification"],
  ["email", "email", "Email", "mail"],
  ["sms", "sms", "SMS", "sms"],
] as const;

export default function NotificationPlaygrounds() {
  return (
    <>
      <ScreenHeader title="Notifications" />
      <p className="mb-0 text-body-secondary">Choose a channel to compose a message and review its history.</p>
      {channels.map(([path, , label, icon]) => (
        <Fragment key={path}>
          {path === "web-push" && <h2 className="h6 fw-semibold mt-2 mb-0">Push notifications</h2>}
          {path === "in-app" && <h2 className="h6 fw-semibold mt-2 mb-0">Messages</h2>}
          <Link className="btn btn-secondary" to={`/admin/playgrounds/notification/${path}`}>
            <ActionIcon action={icon} /> {label}
          </Link>
        </Fragment>
      ))}
    </>
  );
}
