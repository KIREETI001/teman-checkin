export function singaporeTime(value: string): string {
  const plainTime = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (plainTime) {
    const hour = Number(plainTime[1]);
    return `${hour % 12 || 12}:${plainTime[2]}${hour < 12 ? "am" : "pm"}`;
  }
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .replace(/\s/g, "")
    .toLowerCase();
}

export function singaporeAppointmentDate(value: string): string {
  const date = new Date(`${value}T12:00:00+08:00`);
  if (Number.isNaN(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}
