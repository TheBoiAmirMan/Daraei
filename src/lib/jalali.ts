export function newYearDay(year: number) {
  const format = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });
  for (let day = 18; day <= 23; day++) {
    const time = Date.UTC(year + 621, 2, day);
    const p = format.formatToParts(time);
    if (
      p.find((v) => v.type === "year")?.value === String(year) &&
      p.find((v) => v.type === "month")?.value === "1" &&
      p.find((v) => v.type === "day")?.value === "1"
    )
      return time;
  }
  throw new Error("Unsupported Jalali year");
}
export function validJalaliDate(value: string) {
  if (!/^1[34]\d{2}\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/.test(value))
    return false;
  const [y, m, d] = value.split("/").map(Number);
  return d <= jalaliMonthDays(y, m);
}
export function jalaliMonthDays(y: number, m: number) {
  return m <= 6
    ? 31
    : m <= 11
      ? 30
      : Math.round((newYearDay(y + 1) - newYearDay(y)) / 86400000) - 336;
}
export function jalaliMonthWeekday(y: number, m: number) {
  const days = Math.min(m - 1, 6) * 31 + Math.max(0, m - 7) * 30;
  return (new Date(newYearDay(y) + days * 86400000).getUTCDay() + 1) % 7;
}
