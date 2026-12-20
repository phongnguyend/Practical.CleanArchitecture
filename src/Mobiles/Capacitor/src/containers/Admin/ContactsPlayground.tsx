import { ChevronRight, Contact, Mail, MessageSquare, Pencil, Phone, Trash2, Users } from "lucide-react";
import { useState } from "react";
import Modal from "../../components/Modal/Modal";
import { DevicePage, DeletePrompt } from "./DevicePage";
import { useContacts } from "./device";

export default function ContactsPlayground() {
  const directory = useContacts();
  const { people, person, select, send } = directory;
  const [deleting, setDeleting] = useState(false);
  function close() {
    select(undefined);
    setDeleting(false);
  }
  function act(action: string) {
    close();
    void send(action, { id: person?.id });
  }
  return <DevicePage title="Contacts" device={directory} label="Add contact" add={() => send("create")}>
    <input className="form-control directory-search" type="search" placeholder="Search name, phone or email" aria-label="Search contacts"
      value={directory.query} onChange={e => directory.search(e.target.value)} />
    <div className="directory-filters">
      {Object.entries({ All: Users, Phone, Email: Mail }).map(([label, Icon]) =>
        <button key={label} aria-pressed={directory.filter === label} onClick={() => directory.choose(label)}>
          <Icon size={17} /> {label}
        </button>)}
    </div>
    <small className="text-body-secondary">{directory.count}</small>
    <div className="contact-list">
      {people.map(p => <button key={p.id} onClick={() => select(p)} className="device-row">
        <span className="contact-avatar">{p.name.slice(0, 1).toUpperCase()}</span>
        <span className="flex-fill"><strong>{p.name}</strong><small>{p.phones[0] || p.emails[0] || p.company}</small></span>
        <ChevronRight size={18} />
      </button>)}
    </div>
    {person && (deleting ? <DeletePrompt close={() => setDeleting(false)} name={person.name} confirm={() => act("delete")} />
      : <Modal show onHide={close}>
        <Modal.Header><Modal.Title>{person.name}</Modal.Title></Modal.Header>
        <Modal.Body>
          <div className="d-grid gap-2 text-break">
            {person.company}
            {person.phones.map(value => <div key={value}>{value}
              <div className="d-flex gap-2">
                <button className="btn btn-secondary" onClick={() => send("call", { value })}><Phone size={17} /> Call</button>
                <button className="btn btn-secondary" onClick={() => send("message", { value })}><MessageSquare size={17} /> Message</button>
              </div>
            </div>)}
            {person.emails.map(value => <button key={value} className="btn btn-link text-break" onClick={() => send("email", { value })}><Mail size={17} /> {value}</button>)}
            <button className="btn btn-secondary" onClick={() => act("view")}><Contact size={17} /> Open in Contacts</button>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button className="btn btn-danger" onClick={() => setDeleting(true)}><Trash2 size={17} /> Delete</button>
          <button className="btn btn-primary" onClick={() => act("edit")}><Pencil size={17} /> Edit</button>
        </Modal.Footer>
      </Modal>)}
  </DevicePage>;
}
