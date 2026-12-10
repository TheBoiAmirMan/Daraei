import { z } from "zod";
import { validJalaliDate } from "../lib/jalali";

export const APP_VERSION = "1.0.1";
export const moneySchema = z.number().int().min(0).max(1_000_000_000_000);
const signedMoney = z
  .number()
  .int()
  .min(-1_000_000_000_000)
  .max(1_000_000_000_000);
const id = z.string().min(1).max(80);
const text = z.string().max(2000);
const title = z.string().trim().min(1).max(120);
export const monthSchema = z.string().regex(/^(1[34]\d{2})-(0[1-9]|1[0-2])$/);
const date = z.string().datetime();
const jalaliDate = z.string().refine(validJalaliDate, "تاریخ شمسی معتبر نیست.");
export const accountTypes = {
  bank: "حساب بانکی",
  cash: "پول نقد",
  saving: "پس‌انداز",
  fund: "صندوق سرمایه‌گذاری",
  gold: "طلا",
  currency: "ارز",
  other: "سایر دارایی‌ها",
} as const;
export const incomeTypes = {
  salary: "حقوق",
  bonus: "پاداش",
  project: "پروژه",
  side: "درآمد جانبی",
  other: "سایر",
} as const;
export const adjustmentTypes = {
  loan: "دریافت وام (+)",
  repayment: "بازپرداخت اصل وام (−)",
  lending: "قرض دادن (−)",
  collection: "وصول طلب (+)",
  valuation: "تغییر ارزش دارایی (±)",
  boundary: "ورود / خروج دارایی (±)",
  correction: "اصلاح موجودی (±)",
  transfer: "انتقال داخلی (صفر)",
} as const;
export const accountSchema = z.object({
  id,
  name: title,
  type: z.enum(["bank", "cash", "saving", "fund", "gold", "currency", "other"]),
  balance: moneySchema,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.enum(["wallet", "bank", "gem"]),
  notes: text,
  liquid: z.boolean(),
  spendable: z.boolean(),
  active: z.boolean(),
  updatedAt: date,
});
export const monthRecordSchema = z.object({
  id,
  month: monthSchema,
  status: z.enum(["draft", "final"]),
  notes: text,
  updatedAt: date,
});
export const snapshotSchema = z.object({
  id,
  accountId: id,
  monthId: id,
  balance: moneySchema,
});
export const incomeSchema = z.object({
  id,
  title,
  amount: moneySchema,
  type: z.enum(["salary", "bonus", "project", "side", "other"]),
  date: jalaliDate,
  month: monthSchema,
  status: z.enum(["expected", "received"]),
  notes: text,
  source: z.enum(["individual", "monthly"]),
});
export const adjustmentSchema = z
  .object({
    id,
    monthId: id,
    type: z.enum([
      "loan",
      "repayment",
      "lending",
      "collection",
      "valuation",
      "boundary",
      "correction",
      "transfer",
    ]),
    amount: signedMoney,
    notes: text,
  })
  .superRefine((v, ctx) => {
    if (
      (["loan", "collection"].includes(v.type) && v.amount < 0) ||
      (["repayment", "lending"].includes(v.type) && v.amount > 0) ||
      (v.type === "transfer" && v.amount !== 0)
    )
      ctx.addIssue({
        code: "custom",
        message: "علامت مبلغ تعدیل با نوع آن سازگار نیست.",
      });
  });
export const debtSchema = z.object({
  id,
  title,
  type: z.enum(["debt", "receivable"]),
  initial: moneySchema,
  remaining: moneySchema,
  date: jalaliDate,
  due: z.union([jalaliDate, z.literal("")]),
  notes: text,
  includedInAssets: z.boolean(),
});
export const paymentSchema = z.object({
  id,
  debtId: id,
  amount: moneySchema.refine((v) => v > 0),
  date: jalaliDate,
});
export const wishSchema = z.object({
  id,
  name: title,
  price: moneySchema.refine((v) => v > 0),
  category: text,
  priority: z.enum(["high", "medium", "low"]),
  link: z
    .string()
    .max(2048)
    .refine(
      (v) => !v || /^https?:\/\/[^\s]+$/i.test(v),
      "لینک باید با https یا http شروع شود.",
    ),
  notes: text,
  purchased: z.boolean(),
  updatedAt: date,
});
export const settingsSchema = z.object({
  financialYears: z
    .array(z.number().int().min(1300).max(1499))
    .max(200)
    .default([]),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default("IRT"),
  theme: z.enum(["dark", "light"]),
  reserve: moneySchema,
  commitments: moneySchema,
  expectedSalary: moneySchema,
  autoBackup: z.boolean(),
  backupPath: z.string().max(2048),
});
export const historicalRecordSchema = z
  .object({
    id,
    period: z.enum(["monthly", "annual"]),
    year: z.number().int().min(1300).max(1499),
    month: z.number().int().min(1).max(12).nullable(),
    date: jalaliDate,
    assets: moneySchema,
    income: moneySchema.nullable(),
    expenses: moneySchema.nullable(),
    liabilities: moneySchema.nullable(),
    receivables: moneySchema.nullable(),
    notes: text,
  })
  .superRefine((r, ctx) => {
    if (
      Number(r.date.slice(0, 4)) !== r.year ||
      (r.period === "annual"
        ? r.month !== null
        : r.month !== Number(r.date.slice(5, 7)))
    )
      ctx.addIssue({
        code: "custom",
        message: "دوره با تاریخ سابقه سازگار نیست.",
      });
  });
export type HistoricalRecord = z.infer<typeof historicalRecordSchema>;
export const stateSchema = z
  .object({
    accounts: z.array(accountSchema).max(1000),
    months: z.array(monthRecordSchema).max(2400),
    snapshots: z.array(snapshotSchema).max(100000),
    incomes: z.array(incomeSchema).max(100000),
    adjustments: z.array(adjustmentSchema).max(100000),
    debts: z.array(debtSchema).max(10000),
    payments: z.array(paymentSchema).max(100000),
    wishes: z.array(wishSchema).max(10000),
    history: z.array(historicalRecordSchema).max(10000).default([]),
    settings: settingsSchema,
  })
  .superRefine((s, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    for (const rows of [
      s.accounts,
      s.months,
      s.snapshots,
      s.incomes,
      s.adjustments,
      s.debts,
      s.payments,
      s.wishes,
      s.history,
    ])
      if (new Set(rows.map((r) => r.id)).size !== rows.length)
        fail("شناسه تکراری در فایل وجود دارد.");
    if (new Set(s.months.map((r) => r.month)).size !== s.months.length)
      fail("ماه تکراری است.");
    if (
      new Set(s.history.map((r) => r.date)).size !== s.history.length ||
      new Set(s.history.map((r) => r.period + ":" + r.year + ":" + r.month))
        .size !== s.history.length
    )
      fail(
        "برای این تاریخ یا دوره سابقه‌ای ثبت شده است؛ همان سابقه را ویرایش کنید.",
      );
    if (
      new Set(s.snapshots.map((r) => r.monthId + ":" + r.accountId)).size !==
      s.snapshots.length
    )
      fail("موجودی ماهانه تکراری است.");
    if (
      new Set(
        s.incomes
          .filter((r) => r.source === "monthly")
          .map((r) => r.month + ":" + r.type),
      ).size !== s.incomes.filter((r) => r.source === "monthly").length
    )
      fail("درآمد تجمیعی تکراری است.");
    const accounts = new Set(s.accounts.map((r) => r.id)),
      months = new Set(s.months.map((r) => r.id)),
      debts = new Set(s.debts.map((r) => r.id));
    if (
      s.snapshots.some(
        (r) => !accounts.has(r.accountId) || !months.has(r.monthId),
      ) ||
      s.adjustments.some((r) => !months.has(r.monthId)) ||
      s.payments.some((r) => !debts.has(r.debtId))
    )
      fail("ارتباط داده‌ها معتبر نیست.");
    for (const d of s.debts)
      if (
        d.remaining !==
        d.initial -
          s.payments
            .filter((p) => p.debtId === d.id)
            .reduce((a, p) => a + p.amount, 0)
      )
        fail("مانده بدهی با پرداخت‌ها سازگار نیست.");
    for (const m of s.months)
      if (m.status === "final" && !s.snapshots.some((r) => r.monthId === m.id))
        fail("ماه نهایی بدون موجودی حساب معتبر نیست.");
    for (const rows of [
      s.accounts,
      s.snapshots,
      s.incomes,
      s.adjustments,
      s.debts,
      s.payments,
      s.wishes,
    ])
      if (
        rows.reduce(
          (a, r) =>
            a +
            Object.entries(r)
              .filter(([k]) =>
                ["balance", "amount", "price", "initial", "remaining"].includes(
                  k,
                ),
              )
              .reduce((n, [, v]) => n + Math.abs(Number(v)), 0),
          0,
        ) > 1_000_000_000_000_000
      )
        fail("مجموع مبالغ خارج از محدوده مجاز است.");
    for (const p of s.payments) {
      const d = s.debts.find((d) => d.id === p.debtId);
      if (d && p.date < d.date)
        fail("تاریخ تسویه نمی‌تواند پیش از تاریخ ثبت تعهد باشد.");
    }
    for (const i of s.incomes.filter((i) => i.source === "monthly")) {
      const m = s.months.find((m) => m.month === i.month);
      if (
        !m ||
        !["salary", "other"].includes(i.type) ||
        (m.status === "draft" && i.status !== "expected") ||
        (m.status === "final" && i.status !== "received")
      )
        fail("درآمد تجمیعی با وضعیت ثبت ماهانه سازگار نیست.");
    }
  });
export type State = z.infer<typeof stateSchema>;
export type Account = z.infer<typeof accountSchema>;
export type Income = z.infer<typeof incomeSchema>;
export type Adjustment = z.infer<typeof adjustmentSchema>;
export type Debt = z.infer<typeof debtSchema>;
export type Wish = z.infer<typeof wishSchema>;
export type MonthRecord = z.infer<typeof monthRecordSchema>;
export const emptyState = (): State => ({
  accounts: [],
  months: [],
  snapshots: [],
  incomes: [],
  adjustments: [],
  debts: [],
  payments: [],
  wishes: [],
  history: [],
  settings: {
    financialYears: [],
    currency: "IRT",
    theme: "dark",
    reserve: 0,
    commitments: 0,
    expectedSalary: 0,
    autoBackup: false,
    backupPath: "",
  },
});
export const newId = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const backupSchema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  appVersion: z.string(),
  exportedAt: date,
  data: stateSchema,
});
export const makeBackup = (data: State) => ({
  schemaVersion: 3 as const,
  appVersion: APP_VERSION,
  exportedAt: now(),
  data,
});
