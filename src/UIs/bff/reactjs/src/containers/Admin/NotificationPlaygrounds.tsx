import { Link } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import NotificationPlayground from "./NotificationPlayground";

const channels = [
  { value: "webpush", path: "web-push", label: "Web Push" },
  { value: "mobilepush", path: "mobile-push", label: "Mobile Push" },
  { value: "inapp", path: "in-app", label: "In-App" },
  { value: "email", path: "email", label: "Email" },
  { value: "sms", path: "sms", label: "SMS" },
] as const;

export default function NotificationPlaygrounds({ channel }: { channel: (typeof channels)[number]["value"] }) {
  return (
    <>
      <nav aria-label="Playground channels" className="nav nav-tabs mb-3 flex-wrap">
        {channels.map(({ value, path, label }) => (
          <Link
            key={value}
            to={`/admin/playgrounds/notification/${path}`}
            className={channel === value ? "nav-link active" : "nav-link"}
            aria-current={channel === value ? "page" : undefined}
          >
            <ActionIcon action="notification" /> {label}
          </Link>
        ))}
      </nav>
      <NotificationPlayground key={channel} channel={channel} />
    </>
  );
}
