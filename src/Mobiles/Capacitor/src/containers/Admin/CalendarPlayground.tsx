import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, List, Rows2, Save, SquareSplitVertical, Trash2, Columns3, X } from "lucide-react";
import { useState } from "react";
import Modal from "../../components/Modal/Modal";
import { DevicePage, DeletePrompt } from "./DevicePage";
import { dayLabel, colorOf, modes, summary, useCalendar } from "./device";

const views: Record<string, typeof CalendarDays> = {
  Compact: Columns3, Stacked: Rows2, Details: SquareSplitVertical, List,
};

function local(ms: number, allDay: boolean) {
  const date = new Date(ms);
  return new Date(ms - date.getTimezoneOffset() * 60000).toISOString().slice(0, allDay ? 10 : 16);
}

export default function CalendarPlayground() {
  const calendar = useCalendar();
  const { date, select, month, mode, draft, patch, sources, send } = calendar;
  const ViewIcon = views[mode];
  const [deleting, setDeleting] = useState(false);
  function close() {
    setDeleting(false);
    calendar.edit(undefined);
  }
  function act(action: string) {
    void send(action, draft);
    close();
  }
  return <DevicePage title="Calendar" device={calendar} label="Add event" add={sources.length ? calendar.add : undefined}>
    <div className="device-panel">
      <div className="month-toolbar">
        <strong>{calendar.label}</strong>
        <button onClick={calendar.goToday}><CalendarCheck size={16} /> Today</button>
        <button aria-label="Previous month" onClick={() => select(month(-1))}><ChevronLeft /></button>
        <button aria-label="Next month" onClick={() => select(month(1))}><ChevronRight /></button>
        <button aria-label="Calendar view" onClick={() => calendar.showMenu(true)}><ViewIcon /></button>
      </div>
      {mode !== "List" && <div className="month-grid">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(name => <small key={name}>{name}</small>)}
        {calendar.days.map(day => <button key={day.start} aria-label={day.description} aria-pressed={date === day.start}
          onClick={() => select(day.start)} style={{ height: mode === "Details" && day.events.length > 1 ? 80 : calendar.height, gridColumn: day.number === 1 ? calendar.offset + 1 : undefined }}>
          <span className={day.start === calendar.today ? "current-date" : ""}>{day.number}</span>
          <div aria-hidden="true" className={"event-marks " + mode}>
            {day.events.slice(0, mode === "Details" ? 2 : 3).map((event, index) =>
              <small key={index} style={{ background: colorOf(event) + (mode === "Details" ? "33" : ""),
                borderLeftColor: colorOf(event) }}>{mode === "Details" && event.title}</small>)}
          </div>
        </button>)}
      </div>}
    </div>
    {calendar.menu && <Modal show onHide={() => calendar.showMenu(false)}>
      <Modal.Header><Modal.Title>Calendar view</Modal.Title></Modal.Header>
      <Modal.Body><div className="d-grid gap-2">{modes.map(option => {
        const Icon = views[option];
        return <button key={option} className={mode === option ? "btn btn-primary" : "btn btn-secondary"} onClick={() => {
          calendar.choose(option);
          calendar.showMenu(false);
        }}><Icon size={18} /> {option}</button>;
      })}</div></Modal.Body>
    </Modal>}
    {!sources.length && <small>No writable calendar. Enable a calendar account and refresh.</small>}
    {!calendar.agenda.length && <div className="device-panel empty-agenda"><CalendarDays />No events scheduled<small>Choose another date or add an event.</small></div>}
    {calendar.agenda.map(day => <section key={day.start}>
      <div className="agenda-heading"><strong>{dayLabel(day.start)}</strong>
        <small>{day.events.length} {day.events.length === 1 ? "event" : "events"}</small></div>
      {!day.events.length && <div className="device-panel empty-agenda"><CalendarDays />No events scheduled<small>Choose another date or add an event.</small></div>}
      {day.events.map(event => <button key={event.id + "-" + event.start} disabled={!event.editable}
        className="device-panel device-row" onClick={() => calendar.edit(event)}>
        <span className="event-stripe" style={{ background: colorOf(event) }} />
        <span className="flex-fill">
          <small>{summary(event)}</small>
          <strong>{event.title || "Untitled"}</strong>
          <small>{[event.calendar, event.location, !event.editable && "Read only"].filter(Boolean).join("  \u00b7  ")}</small>
        </span>
        {event.editable && <ChevronRight size={18} />}
      </button>)}
    </section>)}
    {draft && (deleting ? <DeletePrompt name={draft.title} close={() => setDeleting(false)} confirm={() => act("delete")} />
      : <Modal show onHide={close}>
        <Modal.Header><Modal.Title>{draft.id ? "Edit event" : "Add event"}</Modal.Title></Modal.Header>
        <Modal.Body><div className="d-grid gap-3">
          <label>Title<input className="form-control" value={draft.title} onChange={e => patch({ title: e.target.value })} /></label>
          <label>Location<input className="form-control" value={draft.location} onChange={e => patch({ location: e.target.value })} /></label>
          {!draft.id && <label>Calendar<select className="form-select" value={draft.source} onChange={e => patch({ source: e.target.value })}>
            {sources.map(source => <option key={source.id} value={source.id}>{source.name}</option>)}
          </select></label>}
          <label><input type="checkbox" checked={draft.allDay} onChange={e => patch({ allDay: e.target.checked })} /> All day</label>
          {(["start", "end"] as const).map(key => <label key={key}>
            {key === "start" ? "Starts" : draft.allDay ? "Ends (exclusive)" : "Ends"}
            <input type={draft.allDay ? "date" : "datetime-local"} className="form-control"
              value={local(draft[key], draft.allDay)} onChange={e => {
                if (e.target.value) {
                  patch({ [key]: Date.parse(e.target.value + (draft.allDay ? "T00:00" : "")) });
                }
              }} />
          </label>)}
          {draft.end <= draft.start && <span role="alert">End must follow start.</span>}
        </div></Modal.Body>
        <Modal.Footer>
          {draft.id && <button className="btn btn-danger" onClick={() => setDeleting(true)}><Trash2 size={17} /> Delete</button>}
          <button className="btn btn-secondary" onClick={close}><X size={17} /> Cancel</button>
          <button className="btn btn-primary" disabled={!calendar.valid} onClick={() => act("save")}><Save size={17} /> Save</button>
        </Modal.Footer>
      </Modal>)}
  </DevicePage>;
}
