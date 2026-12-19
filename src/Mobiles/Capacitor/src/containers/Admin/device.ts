import { registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { useCallback, useEffect, useRef, useState } from "react";

export type Person = { id: string; name: string; company: string; phones: string[]; emails: string[] };
export type Appointment = {
  id?: string;
  previous?: number;
  source: string;
  calendar?: string;
  title: string;
  location: string;
  start: number;
  end: number;
  allDay: boolean;
  color?: number;
  editable?: boolean;
};
type DeviceData<T> = { allowed: boolean; items: T[]; sources: { id: string; name: string }[] };
type Feature = "Calendar" | "Contacts";

function useDevice<T>(name: Feature, start?: number, end?: number) {
  const [data, setData] = useState<DeviceData<T>>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const busy = useRef(false);
  const refresh = useCallback(() => setRevision(previous => previous + 1), []);
  useEffect(() => listen(refresh), [refresh]);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const value = await execute(name, JSON.stringify({ action: "load", start, end }));
        if (active) {
          setData(JSON.parse(value));
          setError("");
        }
      } catch {
        if (active) {
          setError("Unable to load data. Check access and refresh.");
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [name, start, end, revision]);
  async function send(action: string, args = {}) {
    if (busy.current) {
      return;
    }
    busy.current = true;
    try {
      const response = JSON.parse(await execute(name, JSON.stringify({ ...args, action })));
      if (response.allowed === false || ["save", "delete", "create", "edit", "allow"].includes(action)) {
        refresh();
      }
    } catch {
      setError("Could not complete the request. Check access and refresh.");
    } finally {
      busy.current = false;
    }
  }
  return { data, error, refresh, send };
}

export function useContacts() {
  const device = useDevice<Person>("Contacts");
  const [query, search] = useState("");
  const [filter, choose] = useState("All");
  const [person, select] = useState<Person>();
  const text = query.trim().toLowerCase();
  const digits = text.replace(/\D/g, "");
  const people = (device.data?.items ?? []).filter(p =>
    (filter !== "Phone" || p.phones.length > 0) && (filter !== "Email" || p.emails.length > 0) &&
    ([p.name, p.company, ...p.phones, ...p.emails].join(" ").toLowerCase().includes(text) ||
      (digits && /^[+0-9 ().-]+$/.test(text) && p.phones.some(number => number.replace(/\D/g, "").includes(digits)))));
  const count = !device.data?.items?.length ? "No contacts yet." : !people.length ? "No matching contacts. Try a different search or filter."
    : people.length === 1 ? "1 contact" : people.length + " contacts";
  return { ...device, count, query, search, filter, choose, person, select, people };
}

export const modes = ["Compact", "Stacked", "Details", "List"];
export function midnight(value: number) {
  return new Date(value).setHours(0, 0, 0, 0);
}

export function useCalendar() {
  const [today, setToday] = useState(() => midnight(Date.now()));
  const [date, select] = useState(today);
  function goToday() {
    const current = midnight(Date.now());
    setToday(current);
    select(current);
  }
  const [mode, choose] = useState("Details");
  const [menu, showMenu] = useState(false);
  const [draft, edit] = useState<Appointment>();
  const selected = new Date(date);
  const month = (offset: number) => +new Date(selected.getFullYear(), selected.getMonth() + offset, 1);
  const device = useDevice<Appointment>("Calendar", month(0), month(1));
  const days = [];
  const cursor = new Date(month(0));
  const offset = cursor.getDay();
  const label = selected.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const items = device.data?.items ?? [];
  while (+cursor < month(1)) {
    const start = +cursor;
    const number = cursor.getDate();
    const end = cursor.setDate(number + 1);
    const events = items.filter(e => e.start < end && e.end > start);
    days.push({ start, number, events, description: "Day " + number + ", " + label + ", " + events.length + " events" });
  }
  const agenda = days.filter(day => mode === "List" ? day.events.length : day.start === date);
  const sources = device.data?.sources ?? [];
  const add = () => {
    const start = selected.setHours(9);
    edit({ source: sources[0].id, start, end: start + 3600000, title: "", location: "", allDay: false });
  };
  function patch(change: Partial<Appointment>) {
    if (!draft) {
      return;
    }
    const next = { ...draft, ...change };
    if (next.allDay) {
      next.start = midnight(next.start);
      next.end = midnight(next.end);
      if (change.allDay && next.start === next.end) {
        const day = new Date(next.start);
        next.end = day.setDate(day.getDate() + 1);
      }
    }
    edit(next);
  }
  const height = mode === "Compact" ? 46 : mode === "Stacked" ? 58 : 64;
  const valid = !!draft?.title.trim() && draft.end > draft.start;
  return { ...device, today, goToday, date, select, mode, choose, menu, showMenu, draft, edit, month, days, offset,
    label, agenda, sources, add, patch, height, valid };
}

export function summary(item: Appointment) {
  const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return item.allDay ? "All day" : time(item.start) + " - " + time(item.end);
}

export function colorOf(item: Appointment) {
  return "#" + (item.color ?? 0x4f46e5).toString(16).padStart(6, "0");
}

export function dayLabel(time: number) {
  return new Date(time).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

type Plugin = { execute(args: { json: string }): Promise<{ json: string }> };
const plugins = { Calendar: registerPlugin<Plugin>("PhoneCalendar"), Contacts: registerPlugin<Plugin>("PhoneContacts") };
async function execute(name: Feature, json: string) {
  return (await plugins[name].execute({ json })).json;
}
function listen(refresh: () => void) {
  const listener = App.addListener("resume", refresh);
  window.addEventListener("focus", refresh);
  return () => {
    window.removeEventListener("focus", refresh);
    void listener.then(handle => handle.remove());
  };
}
