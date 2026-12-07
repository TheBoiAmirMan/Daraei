import { describe, it, expect } from "vitest";
import { account, fixture, income } from "./fixtures";
import {
  emptyState,
  stateSchema,
  backupSchema,
  makeBackup,
} from "../src/domain/model";
import {
  monthlyMetrics,
  netWorth,
  purchasingPower,
  receivedIncome,
  setMonthlyIncome,
  simulate,
  previousMonth,
  reportRows,
} from "../src/domain/finance";
import { amount, groupAmount, money } from "../src/lib/format";
import { changeCurrency } from "../src/domain/currency";
import { validJalaliDate } from "../src/lib/jalali";
describe("currency amounts", () => {
  it("groups Persian digits and parses exact minor units with signed adjustments", () => {
    expect(groupAmount("۱۲۳۴۵۶۷٫۸۹")).toBe("1,234,567.89");
    expect(amount("−۱٬۲۳۴٫۵۶", true, "USD")).toBe(-123456);
    expect(amount("0.001", false, "KWD")).toBe(1);
    expect(() => amount("12.01", false, "JPY")).toThrow();
  });
  it("keeps the numbers and aggregate results when relabeling existing whole amounts", () => {
    const state = fixture();
    const previous = monthlyMetrics(state, "1405-09");
    changeCurrency(state, "USD");
    expect(state.accounts[0].balance).toBe(8_500_000_000);
    expect(monthlyMetrics(state, "1405-09").savings).toBe(
      previous.savings! * 100,
    );
    expect(money(state.accounts[0].balance, "USD")).toContain("۸۵٬۰۰۰٬۰۰۰");
    state.accounts[0].balance++;
    expect(() => changeCurrency(state, "IRT")).toThrow();
  });
  it("keeps legacy backups in toman", () => {
    const backup = makeBackup(fixture());
    const { currency: _currency, ...legacySettings } = backup.data.settings;
    expect(
      backupSchema.parse({
        ...backup,
        schemaVersion: 1,
        data: { ...backup.data, settings: legacySettings },
      }).data.settings.currency,
    ).toBe("IRT");
  });
});
describe("financial engine", () => {
  it("distinguishes an unregistered month from an explicit zero-income month", () => {
    expect(monthlyMetrics(emptyState(), "1405-09").hasIncomeData).toBe(false);
    const s = fixture();
    s.incomes = [];
    expect(monthlyMetrics(s, "1405-09").hasIncomeData).toBe(true);
  });
  it("matches the 70 + 30 - 85 example", () => {
    const r = monthlyMetrics(fixture(), "1405-09");
    expect(r).toMatchObject({
      income: 30e6,
      salary: 25e6,
      other: 5e6,
      change: 15e6,
      expenses: 15e6,
      savings: 15e6,
      rate: 50,
    });
  });
  it("excludes expected salary", () => {
    const s = fixture();
    s.incomes[0].status = "expected";
    expect(receivedIncome(s.incomes)).toBe(5e6);
  });
  it("preserves unknown expenses without a previous finalized month", () => {
    const s = fixture();
    s.months[0].status = "draft";
    expect(monthlyMetrics(s, "1405-09").expenses).toBeNull();
  });
  it("does not bridge a missing month", () => {
    const s = fixture();
    s.months[0].month = "1405-07";
    expect(monthlyMetrics(s, "1405-09").savings).toBeNull();
  });
  it("does not clamp negative expenses", () => {
    const s = fixture();
    s.snapshots[1].balance = 150e6;
    expect(monthlyMetrics(s, "1405-09").expenses).toBe(-50e6);
  });
  it.each([
    ["loan", 20e6],
    ["repayment", -10e6],
    ["lending", -10e6],
    ["collection", 10e6],
    ["valuation", 20e6],
    ["boundary", 20e6],
    ["correction", 20e6],
  ] as const)(
    "handles %s without creating income or expenses",
    (type, value) => {
      const s = fixture();
      s.snapshots[1].balance += value;
      s.adjustments.push({
        id: "a",
        monthId: "m9",
        type,
        amount: value,
        notes: "",
      });
      expect(monthlyMetrics(s, "1405-09")).toMatchObject({
        income: 30e6,
        expenses: 15e6,
        savings: 15e6,
      });
    },
  );
  it("ignores internal transfers in aggregate", () => {
    const s = fixture();
    s.accounts.push(account("second", 20e6));
    s.snapshots[0].balance -= 10e6;
    s.snapshots.push({
      id: "s82",
      accountId: "second",
      monthId: "m8",
      balance: 10e6,
    });
    s.adjustments.push({
      id: "t",
      monthId: "m9",
      type: "transfer",
      amount: 0,
      notes: "",
    });
    expect(monthlyMetrics(s, "1405-09").expenses).toBe(15e6);
  });
  it("recomputes the next month after backdated edit", () => {
    const s = fixture();
    s.snapshots[0].balance = 60e6;
    expect(monthlyMetrics(s, "1405-09").expenses).toBe(5e6);
    expect(s.accounts[0].balance).toBe(85e6);
  });
  it("does not count the monthly salary twice", () => {
    const s = fixture();
    setMonthlyIncome(s, "1405-09", 30e6, 5e6);
    setMonthlyIncome(s, "1405-09", 30e6, 5e6);
    expect(receivedIncome(s.incomes)).toBe(35e6);
    expect(s.incomes.filter((i) => i.source === "monthly")).toHaveLength(1);
  });
  it("rejects totals below independently registered income", () => {
    const s = fixture();
    expect(() => setMonthlyIncome(s, "1405-09", 20e6, 0)).toThrow();
  });
  it("does not treat a zero income as a zero savings rate", () => {
    const s = fixture();
    s.incomes = [];
    expect(monthlyMetrics(s, "1405-09").rate).toBeNull();
  });
  it("ignores drafts in reports", () => {
    const s = fixture();
    s.months[1].status = "draft";
    expect(reportRows(s)).toHaveLength(1);
  });
  it("keeps excluded, illiquid and inactive accounts out of spending budget", () => {
    const s = fixture();
    s.accounts.push({
      ...account("gold", 50e6),
      type: "gold",
      spendable: false,
      liquid: false,
    });
    s.accounts.push({ ...account("inactive", 20e6), active: false });
    s.settings.reserve = 10e6;
    s.settings.commitments = 5e6;
    expect(purchasingPower(s)).toMatchObject({
      total: 155e6,
      spendable: 85e6,
      available: 70e6,
    });
  });
  it("shows shortfall independently from clamped available budget", () => {
    const s = fixture();
    s.settings.reserve = 90e6;
    expect(purchasingPower(s)).toMatchObject({ available: 0, shortfall: 5e6 });
  });
  it("adds receivables and subtracts debts without duplication", () => {
    const s = fixture();
    s.debts = [
      {
        id: "d",
        title: "وام",
        type: "debt",
        initial: 10e6,
        remaining: 10e6,
        date: "1405/09/01",
        due: "",
        notes: "",
        includedInAssets: false,
      },
      {
        id: "r",
        title: "طلب",
        type: "receivable",
        initial: 5e6,
        remaining: 5e6,
        date: "1405/09/01",
        due: "",
        notes: "",
        includedInAssets: false,
      },
    ];
    expect(netWorth(s)).toBe(80e6);
    s.debts[1].includedInAssets = true;
    expect(netWorth(s)).toBe(75e6);
  });
  it("simulates several wishes without mutating state", () => {
    const s = fixture();
    s.settings.reserve = 10e6;
    for (let i = 0; i < 2; i++)
      s.wishes.push({
        id: String(i),
        name: "خرید",
        price: 40e6,
        category: "",
        priority: "medium",
        link: "",
        notes: "",
        purchased: false,
        updatedAt: "2026-12-05T12:00:00.000Z",
      });
    const copy = structuredClone(s);
    expect(simulate(s, ["0", "1"])).toMatchObject({
      cost: 80e6,
      remaining: 5e6,
      shortfall: 5e6,
      available: 0,
      reserveUsed: 5e6,
    });
    expect(s).toEqual(copy);
  });
  it("rolls Jalali year correctly", () =>
    expect(previousMonth("1405-01")).toBe("1404-12"));
});
describe("validation", () => {
  it("normalizes Persian and Arabic numbers", () => {
    expect(amount("۱۲٬۳۴۵")).toBe(12345);
    expect(amount("١٢٣")).toBe(123);
  });
  it.each(["1.5", "-1", "abc", "9007199254740992", ""])(
    "rejects invalid monetary input %s",
    (v) => expect(() => amount(v)).toThrow(),
  );
  it("validates actual Jalali leap days", () => {
    expect(validJalaliDate("1403/12/30")).toBe(true);
    expect(validJalaliDate("1404/12/30")).toBe(false);
    expect(validJalaliDate("1405/07/31")).toBe(false);
    expect(validJalaliDate("1405/01/31")).toBe(true);
  });
  it("roundtrips complete backups", () => {
    const s = fixture();
    expect(
      backupSchema.parse(JSON.parse(JSON.stringify(makeBackup(s)))),
    ).toMatchObject({ schemaVersion: 2, data: s });
  });
  it("rejects unknown backup versions", () =>
    expect(() =>
      backupSchema.parse({ ...makeBackup(emptyState()), schemaVersion: 3 }),
    ).toThrow());
  it("rejects dangling snapshot references", () => {
    const s = fixture();
    s.snapshots[0].accountId = "missing";
    expect(() => stateSchema.parse(s)).toThrow();
  });
  it("rejects duplicate months", () => {
    const s = fixture();
    s.months[1].month = s.months[0].month;
    expect(() => stateSchema.parse(s)).toThrow();
  });
  it("rejects duplicated aggregate salaries", () => {
    const s = fixture();
    s.incomes = [
      { ...income(), id: "one", source: "monthly" },
      { ...income(), id: "two", source: "monthly" },
    ];
    expect(() => stateSchema.parse(s)).toThrow();
  });
  it("rejects an incorrect loan adjustment sign", () => {
    const s = fixture();
    s.adjustments.push({
      id: "a",
      monthId: "m9",
      type: "loan",
      amount: -100,
      notes: "",
    });
    expect(() => stateSchema.parse(s)).toThrow();
  });
  it("rejects mismatched debt balances", () => {
    const s = fixture();
    s.debts.push({
      id: "d",
      title: "وام",
      type: "debt",
      initial: 100,
      remaining: 90,
      date: "1405/09/01",
      due: "",
      notes: "",
      includedInAssets: false,
    });
    expect(() => stateSchema.parse(s)).toThrow();
  });
});
