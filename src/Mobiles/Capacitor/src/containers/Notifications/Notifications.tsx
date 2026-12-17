import PushInbox from "./PushInbox";
import { useNotificationStatus } from "../../core/notifications";

export default function Notifications() {
  const status = useNotificationStatus();
  return (
    <section className="card">
      <div className="card-header">Notifications</div>
      <div className="card-body">
        <p role="status">{status}</p>
        <PushInbox />
      </div>
    </section>
  );
}
