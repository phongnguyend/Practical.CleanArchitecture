import type { ReactNode } from "react";
import { CalendarDays, Plus, Settings, Trash2, Users, X } from "lucide-react";
import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import Modal from "../../components/Modal/Modal";

type Props = {
  title: string;
  device: {
    data?: { allowed: boolean };
    refresh(): void;
    send(action: string): Promise<void>;
    error: string;
  };
  label: string;
  add?: () => void;
  children: ReactNode;
};

export function DevicePage({ title, device, label, add, children }: Props) {
  return <>
    <ScreenHeader title={title} onRefresh={device.refresh} />
    {device.error && <p role="alert">{device.error}</p>}
    {device.data?.allowed === false && <div className="d-grid gap-2">
      <button className="btn btn-primary" onClick={() => device.send("allow")}>{title === "Contacts" ? <Users size={18} /> : <CalendarDays size={18} />} Allow {title.toLowerCase()} access</button>
      <button className="btn btn-secondary" onClick={() => device.send("settings")}><Settings size={17} /> Open settings</button>
    </div>}
    {device.data?.allowed && <div className="d-grid gap-2 pb-5">
      {children}
      {add && <div className="floating-create">
        <button className="btn btn-primary" onClick={add}><Plus size={18} /> {label}</button>
      </div>}
    </div>}
  </>;
}

export function DeletePrompt({ name, close, confirm }: { name: string; close(): void; confirm(): void }) {
  return <Modal show onHide={close}>
    <Modal.Header><Modal.Title>Delete {name}?</Modal.Title></Modal.Header>
    <Modal.Body>This also deletes it from your phone.</Modal.Body>
    <Modal.Footer>
      <button className="btn btn-secondary" onClick={close}><X size={17} /> Cancel</button>
      <button className="btn btn-danger" onClick={confirm}><Trash2 size={17} /> Delete</button>
    </Modal.Footer>
  </Modal>;
}
