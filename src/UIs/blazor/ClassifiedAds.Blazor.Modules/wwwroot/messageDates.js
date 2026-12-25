// Format on the browser so Blazor Server uses the viewer's calendar day.
export function messageDates(values) {
  const day = new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", year: "numeric",
  });
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const now = new Date();
  const today = day.format(now);
  now.setDate(now.getDate() - 1);
  const yesterday = day.format(now);
  return values.map(value => {
    const local = new Date(/(Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + "Z");
    if (Number.isNaN(local.getTime())) {
      return ["Unknown date", "", ""];
    }
    const date = day.format(local);
    const label = date === today ? "Today" : date === yesterday ? "Yesterday" : weekday.format(local);
    return [date, time.format(local), label];
  });
}
