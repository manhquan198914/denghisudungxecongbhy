// Build a Google Calendar "create event" URL (manual fallback, no API needed).
// Times are formatted in UTC as required by Google's render URL.

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toGoogleUtc(input: string | Date) {
  const d = typeof input === "string" ? new Date(input) : input;
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    "T" +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    "Z"
  );
}

export interface GCalEventInput {
  title: string;
  start: string | Date;
  end: string | Date;
  location?: string | null;
  details?: string | null;
}

export function buildGoogleCalendarUrl(e: GCalEventInput) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${toGoogleUtc(e.start)}/${toGoogleUtc(e.end)}`,
    ctz: "Asia/Ho_Chi_Minh",
  });
  if (e.location) params.set("location", e.location);
  if (e.details) params.set("details", e.details);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
