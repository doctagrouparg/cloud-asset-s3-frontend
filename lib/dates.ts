// With the time zone fixed, the server and any browser show the same.
const format = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Takes a date as the API sends it, "2026-12-22T15:04:05Z", and returns "22/12/2026, 12:04".
export const formatDate = (date: string) => format.format(new Date(date));
