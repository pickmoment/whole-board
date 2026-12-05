export type CurrentTimeKind = "date" | "time" | "datetime";
/** Resolve the clock and device timezone at the moment the user inserts a value. */
export function currentTimeValue(
  kind: CurrentTimeKind,
  now = new Date(),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`,
    time = `${parts.hour}:${parts.minute}:${parts.second}`;
  return kind === "date" ? date : kind === "time" ? time : `${date} ${time}`;
}
