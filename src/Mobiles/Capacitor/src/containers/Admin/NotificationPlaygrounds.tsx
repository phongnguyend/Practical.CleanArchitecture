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
      {channels.map(([path, , label, icon]) => (
        <Link key={path} className="btn btn-secondary" to={`/admin/playgrounds/notification/${path}`}>
          <ActionIcon action={icon} /> {label}
        </Link>
      ))}
    </>
  );
}
