export const months = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];
export const digits = (v: string) =>
  v
    .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
export const DEFAULT_CURRENCY = "IRT";
export const currencies = [
  DEFAULT_CURRENCY,
  ...Intl.supportedValuesOf("currency"),
];
const currencyNames = new Intl.DisplayNames("fa", { type: "currency" });
export const currencyLabel = (code: string) =>
  code === DEFAULT_CURRENCY ? "تومان" : (currencyNames.of(code) ?? code);
export const currencyScale = (code: string) =>
  code === DEFAULT_CURRENCY
    ? 0
    : new Intl.NumberFormat("en", {
        style: "currency",
        currency: code,
      }).resolvedOptions().maximumFractionDigits!;
const rawAmount = (value: string) =>
  digits(value)
    .replace(/[,٬\s]/g, "")
    .replace(/٫/g, ".")
    .replace(/−/g, "-");
export function groupAmount(value: string) {
  const raw = rawAmount(value);
  if (!/^-?\d*(\.\d*)?$/.test(raw)) return value;
  const [whole, fraction] = raw.split(".");
  const integer =
    fraction !== undefined && !/\d/.test(whole) ? whole + "0" : whole;
  return (
    integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (fraction === undefined ? "" : "." + fraction)
  );
}
export function amount(
  v: FormDataEntryValue | null,
  signed = false,
  code = DEFAULT_CURRENCY,
) {
  const raw = rawAmount(String(v ?? ""));
  const match = /^(-?)(\d+)(?:\.(\d*))?$/.exec(raw);
  const scale = currencyScale(code);
  if (
    !match ||
    (match[3]?.length ?? 0) > scale ||
    (scale === 0 && match[3] !== undefined)
  )
    throw new Error(
      scale
        ? `مبلغ را با حداکثر ${number(scale)} رقم اعشار وارد کنید.`
        : "مبلغ را به صورت عدد صحیح وارد کنید.",
    );
  const n = Number(match[1] + match[2] + (match[3] ?? "").padEnd(scale, "0"));
  if (!Number.isSafeInteger(n) || Math.abs(n) > 1e12 || (!signed && n < 0))
    throw new Error("مبلغ خارج از محدوده مجاز است.");
  return n;
}
export const number = (n: number | null | undefined) =>
  n === null || n === undefined
    ? "نامشخص"
    : new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 }).format(n);
export const majorAmount = (n: number, code: string) =>
  n / 10 ** currencyScale(code);
export const moneyNumber = (n: number | null | undefined, code: string) =>
  n == null
    ? "نامشخص"
    : new Intl.NumberFormat("fa-IR", {
        maximumFractionDigits: currencyScale(code),
      }).format(majorAmount(n, code));
export const money = (n: number | null | undefined, code = DEFAULT_CURRENCY) =>
  n == null ? "نامشخص" : `${moneyNumber(n, code)} ${currencyLabel(code)}`;
export const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return `${months[m - 1]} ${number(y).replace(/٬/g, "")}`;
};
export const jalaliToday = () =>
  new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Tehran",
  }).formatToParts(new Date());
export function currentMonth() {
  const p = jalaliToday();
  return `${p.find((x) => x.type === "year")!.value}-${p.find((x) => x.type === "month")!.value}`;
}
export function today() {
  const p = jalaliToday();
  return `${p.find((x) => x.type === "year")!.value}/${p.find((x) => x.type === "month")!.value}/${p.find((x) => x.type === "day")!.value}`;
}
export const dateLabel = (v: string) =>
  new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(v));
