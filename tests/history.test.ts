import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LocalDatabase } from "../server/database";
import {
  emptyState,
  stateSchema,
  backupSchema,
  makeBackup,
  type HistoricalRecord,
} from "../src/domain/model";
import {
  financialHistory,
  annualHistory,
  historyConflict,
  financialYears,
} from "../src/domain/history";
import { exportTables, csvReport } from "../src/data/exports";
import { changeCurrency } from "../src/domain/currency";
import { fixture } from "./fixtures";
function record(overrides: Partial<HistoricalRecord> = {}): HistoricalRecord {
  return {
    id: "h1",
    period: "annual",
    year: 1403,
    month: null,
    date: "1403/12/30",
    assets: 120000000,
    income: null,
    expenses: null,
    liabilities: null,
    receivables: null,
    notes: "",
    ...overrides,
  };
}
describe("historical snapshots", () => {
  it("automatically exposes years from annual, monthly and detailed records", () => {
    const s = fixture();
    s.settings.financialYears = [1401];
    s.history = [
      record(),
      record({
        id: "h2",
        period: "monthly",
        year: 1402,
        month: 7,
        date: "1402/07/30",
      }),
    ];
    const years = financialYears(s);
    expect(years).toContain("1401");
    expect(years).toContain("1402");
    expect(years).toContain("1403");
    expect(years).toContain(s.months[0].month.slice(0, 4));
  });
  it("filters years, preserves missing flows and never creates monthly rows from annual records", () => {
    const s = emptyState();
    s.history = [
      record(),
      record({ id: "h2", year: 1404, date: "1404/12/29", assets: 150000000 }),
    ];
    expect(financialHistory(s, "1403")).toHaveLength(1);
    expect(financialHistory(s, "1402")).toEqual([]);
    expect(financialHistory(s)[0]).toMatchObject({
      income: null,
      expenses: null,
      period: "annual",
    });
    expect(annualHistory(s)[1].change).toBe(30000000);
  });
  it("uses the last balance once and does not sum monthly and annual assets", () => {
    const s = emptyState();
    s.history = [
      record({ period: "monthly", month: 8, date: "1403/08/30", assets: 200 }),
      record({ id: "h2", assets: 300 }),
    ];
    expect(annualHistory(s)[0].latest.assets).toBe(300);
    expect(financialHistory(s)).toHaveLength(2);
  });
  it("does not claim year over year change across gaps", () => {
    const s = emptyState();
    s.history = [
      record(),
      record({ id: "h2", year: 1405, date: "1405/12/29" }),
    ];
    expect(annualHistory(s)[1].change).toBeNull();
  });
  it("prefers detailed records at a conflicting date without deleting the summary", () => {
    const s = fixture();
    const point = financialHistory(s)[0];
    s.history = [
      record({
        year: Number(point.date.slice(0, 4)),
        date: point.date,
        assets: 1,
      }),
    ];
    expect(historyConflict(s, point.date)).toBe(true);
    expect(financialHistory(s).find((p) => p.date === point.date)?.source).toBe(
      "detailed",
    );
    expect(s.history).toHaveLength(1);
  });
  it("keeps live accounts unchanged and does not combine Toman with other currencies", () => {
    const s = fixture();
    s.history = [record()];
    const accounts = structuredClone(s.accounts);
    financialHistory(s, "1403");
    annualHistory(s);
    expect(s.accounts).toEqual(accounts);
    changeCurrency(s, "USD");
    expect(s.history[0].assets).toBe(120000000);
    expect(financialHistory(s)).toHaveLength(1);
    expect(financialHistory(s)[0].source).toBe("summary");
  });
  it("rejects duplicate dates and duplicate periods even when dates differ", () => {
    const s = emptyState();
    s.history = [record(), record({ id: "h2" })];
    expect(() => stateSchema.parse(s)).toThrow();
    s.history[1].date = "1403/11/01";
    expect(() => stateSchema.parse(s)).toThrow();
  });
  it("rejects invalid Jalali dates and inconsistent periods", () => {
    for (const r of [
      record({ date: "1404/12/30", year: 1404 }),
      record({ month: 3 }),
      record({ period: "monthly", month: 8 }),
    ]) {
      expect(() =>
        stateSchema.parse({ ...emptyState(), history: [r] }),
      ).toThrow();
    }
  });
  it("restores old backups with an empty history and roundtrips the new format", () => {
    const old = { ...emptyState() } as Record<string, unknown>;
    delete old.history;
    for (const version of [1, 2])
      expect(
        backupSchema.parse({
          ...makeBackup(emptyState()),
          schemaVersion: version,
          data: old,
        }).data.history,
      ).toEqual([]);
    const s = emptyState();
    s.history = [record()];
    expect(
      backupSchema.parse(JSON.parse(JSON.stringify(makeBackup(s)))).data,
    ).toEqual(s);
  });
  it("includes optional unknown values and Toman units in Excel and CSV exports", () => {
    const s = emptyState();
    s.history = [record()];
    const table = exportTables(s).find((t) => t.name === "سوابق خلاصه")!;
    expect(table.rows[0][4]).toBe(120000000);
    expect(table.rows[0][5]).toBeNull();
    expect(csvReport(s)).toContain("IRT");
    expect(csvReport(s)).toContain("120000000");
  });
  it("migrates a populated v2 database without losing data and restores snapshots atomically", () => {
    mkdirSync(resolve(".dev"), { recursive: true });
    const folder = mkdtempSync(resolve(".dev/history-test-"));
    const path = join(folder, "db.sqlite");
    let db: LocalDatabase | undefined;
    try {
      const old = new DatabaseSync(path);
      old.exec(
        readFileSync(resolve("src-tauri/migrations/001_initial.sql"), "utf8"),
      );
      old.exec(
        readFileSync(resolve("src-tauri/migrations/002_currency.sql"), "utf8"),
      );
      old
        .prepare("INSERT INTO accounts(id,payload) VALUES(?,?)")
        .run(fixture().accounts[0].id, JSON.stringify(fixture().accounts[0]));
      old.close();
      db = new LocalDatabase(path);
      const before = db.load();
      expect(before.data.accounts).toEqual([fixture().accounts[0]]);
      const next = structuredClone(before.data);
      next.history = [record()];
      db.commit(next, before.revision, true);
      db.close();
      db = new LocalDatabase(path);
      expect(db.load().data.history).toEqual([record()]);
      const duplicate = {
        ...next,
        history: [record(), record({ id: "duplicate" })],
      };
      expect(() => db!.commit(duplicate, db!.load().revision, true)).toThrow();
      expect(db.load().data).toEqual(next);
      expect(db.db.prepare("PRAGMA user_version").get()?.user_version).toBe(3);
    } finally {
      db?.close();
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
