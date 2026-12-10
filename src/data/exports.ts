import type { State } from "../domain/model";
import { accountTypes, incomeTypes } from "../domain/model";
import { reportRows } from "../domain/finance";
import { historyConflict } from "../domain/history";
import { monthLabel, majorAmount } from "../lib/format";
import { repository } from "./repository";
const safe = (v: unknown) =>
  typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
export function exportTables(s: State) {
  const code = s.settings.currency;
  const label = (name: string) =>
    name + " (" + (code === "IRT" ? "تومان" : code) + ")";
  const major = (value: number | null) =>
    value === null ? null : majorAmount(value, code);
  return [
    {
      name: "حساب‌ها",
      headers: [
        "نام",
        "نوع",
        label("موجودی"),
        "فعال",
        "نقدشونده",
        "قابل خرج",
        "آخرین به‌روزرسانی",
      ],
      rows: s.accounts.map((a) => [
        a.name,
        accountTypes[a.type],
        major(a.balance),
        a.active,
        a.liquid,
        a.spendable,
        a.updatedAt,
      ]),
    },
    {
      name: "درآمدها",
      headers: ["عنوان", "نوع", label("مبلغ"), "ماه", "تاریخ", "وضعیت", "منبع"],
      rows: s.incomes.map((i) => [
        i.title,
        incomeTypes[i.type],
        major(i.amount),
        i.month,
        i.date,
        i.status === "received" ? "دریافت‌شده" : "مورد انتظار",
        i.source,
      ]),
    },
    {
      name: "گزارش ماهانه",
      headers: [
        "ماه",
        label("حقوق"),
        label("سایر درآمد"),
        label("درآمد کل"),
        label("مخارج برآوردی"),
        label("پس‌انداز برآوردی"),
        label("تغییر موجودی"),
        label("تعدیل"),
        "نرخ پس‌انداز",
      ],
      rows: reportRows(s).map((r) => [
        monthLabel(r.month),
        major(r.salary),
        major(r.other),
        major(r.income),
        major(r.expenses),
        major(r.savings),
        major(r.change),
        major(r.adjustments),
        r.rate,
      ]),
    },
    {
      name: "بدهی‌ها و طلب‌ها",
      headers: [
        "عنوان",
        "نوع",
        label("مبلغ اولیه"),
        label("مانده"),
        "تاریخ",
        "سررسید",
      ],
      rows: s.debts.map((d) => [
        d.title,
        d.type === "debt" ? "بدهی" : "طلب",
        major(d.initial),
        major(d.remaining),
        d.date,
        d.due,
      ]),
    },
    {
      name: "لیست خرید",
      headers: [
        "نام",
        label("قیمت"),
        "دسته‌بندی",
        "اولویت",
        "خریداری‌شده",
        "تاریخ قیمت",
      ],
      rows: s.wishes.map((w) => [
        w.name,
        major(w.price),
        w.category,
        w.priority,
        w.purchased,
        w.updatedAt,
      ]),
    },
    {
      name: "سوابق خلاصه",
      headers: [
        "تاریخ",
        "دوره",
        "سال شمسی",
        "ماه",
        "دارایی (تومان)",
        "درآمد دوره (تومان)",
        "مخارج دوره (تومان)",
        "بدهی (تومان)",
        "طلب (تومان)",
        "یادداشت",
      ],
      rows: s.history.map((r) => [
        r.date,
        r.period === "annual" ? "سالانه" : "ماهانه",
        r.year,
        r.month,
        r.assets,
        r.income,
        r.expenses,
        r.liabilities,
        r.receivables,
        r.notes,
      ]),
    },
    {
      name: "موجودی ماهانه",
      headers: ["شناسه حساب", "ماه", label("موجودی"), "وضعیت"],
      rows: s.snapshots.map((r) => [
        s.accounts.find((a) => a.id === r.accountId)?.name,
        s.months.find((m) => m.id === r.monthId)?.month,
        major(r.balance),
        s.months.find((m) => m.id === r.monthId)?.status,
      ]),
    },
  ];
}
export function csvReport(s: State) {
  const t = exportTables(s)[2];
  const rows = [
    [
      ...t.headers.map((h) => h.replace(/ \([^)]*\)$/, "")),
      "نوع سابقه",
      "واحد",
      "تاریخ سنجش دارایی",
      "دارایی",
    ],
    ...t.rows.map((row) => [
      ...row,
      "تفصیلی ماهانه",
      s.settings.currency,
      "",
      null,
    ]),
    ...s.history.map((r) => [
      r.year + (r.month ? "-" + String(r.month).padStart(2, "0") : ""),
      null,
      null,
      r.income,
      r.expenses,
      r.income !== null && r.expenses !== null ? r.income - r.expenses : null,
      null,
      null,
      null,
      (r.period === "annual" ? "خلاصه سالانه" : "خلاصه ماهانه") +
        (historyConflict(s, r.date) ? " · تفصیلی اولویت دارد" : ""),
      "IRT",
      r.date,
      r.assets,
    ]),
  ];
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map(
            (v) =>
              '"' + String(safe(v ?? "نامشخص")).replaceAll('"', '""') + '"',
          )
          .join(","),
      )
      .join("\r\n")
  );
}
export async function exportExcel(s: State) {
  const { buildXlsx } = await import("../lib/xlsx");
  return repository.exportBytes("daraei.xlsx", buildXlsx(exportTables(s)));
}
