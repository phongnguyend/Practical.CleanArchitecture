import PushInbox from "./PushInbox";

export default function Notifications() {
  return (
    <section className="card">
      <h1 className="card-header mb-0">Notifications</h1>
      <div className="card-body">
        <PushInbox />
      </div>
    </section>
  );
}
