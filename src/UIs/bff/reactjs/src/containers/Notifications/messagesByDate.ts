const dayFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export function messagesByDate<T extends { createdAt: string }>(items: readonly T[] = []) {
  const now = new Date();
  const today = dayFormat.format(now);
  now.setDate(now.getDate() - 1);
  const yesterday = dayFormat.format(now);
  type Group = { day: string; label: string; messages: (T & { localTime: string })[] };
  const groups = new Map<string, Group>();
  for (const item of items) {
    // SQL-backed push and inbox timestamps are UTC even when the offset is omitted.
    const value = item.createdAt;
    const created = new Date(/(Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + "Z");
    const valid = !Number.isNaN(created.getTime());
    const day = valid ? dayFormat.format(created) : "Unknown date";
    let group = groups.get(day);
    if (!group) {
      const label = day === today ? "Today" : day === yesterday ? "Yesterday" : valid ? weekday.format(created) : "";
      group = { day, label, messages: [] };
      groups.set(day, group);
    }
    group.messages.push({ ...item, localTime: valid ? timeFormat.format(created) : "" });
  }
  return Array.from(groups.values());
}
