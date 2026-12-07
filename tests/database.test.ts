import { afterEach, describe, it, expect } from "vitest";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { resolve, join, sep } from "node:path";
import { LocalDatabase } from "../server/database";
import { fixture, account } from "./fixtures";
import { emptyState, backupSchema, makeBackup } from "../src/domain/model";
let db: LocalDatabase | undefined;
let folder: string | undefined;
function open() {
  mkdirSync(resolve(".dev"), { recursive: true });
  folder = mkdtempSync(resolve(".dev/test-"));
  db = new LocalDatabase(join(folder, "data.sqlite"));
  return db;
}
afterEach(() => {
  db?.close();
  db = undefined;
  if (folder) {
    if (!resolve(folder).startsWith(resolve(".dev") + sep))
      throw new Error("Unexpected test cleanup path");
    rmSync(folder, { recursive: true, force: true });
  }
});
describe("real SQLite persistence", () => {
  it("starts empty and survives close and reopen", () => {
    const d = open();
    expect(d.load().data).toEqual(emptyState());
    d.commit(fixture(), 0);
    d.close();
    db = new LocalDatabase(d.path);
    expect(db.load().data).toEqual(fixture());
    expect(db.load().revision).toBe(1);
  });
  it("enforces optimistic revisions", () => {
    const d = open();
    d.commit(fixture(), 0);
    expect(() => d.commit(emptyState(), 0)).toThrow();
    expect(d.load().data).toEqual(fixture());
  });
  it("rolls back after a mid-restore database failure", () => {
    const d = open();
    d.commit(fixture(), 0);
    d.db.exec(
      "CREATE TRIGGER inject_failure BEFORE INSERT ON accounts WHEN json_extract(NEW.payload,'$.name')='FAIL' BEGIN SELECT RAISE(ABORT,'Injected failure'); END",
    );
    const next = fixture();
    next.accounts[0].name = "FAIL";
    expect(() => d.commit(next, 1, true)).toThrow();
    expect(d.load().data).toEqual(fixture());
    expect(d.load().revision).toBe(1);
    const backups = readdirSync(join(folder!, "backups"));
    expect(backups).toHaveLength(1);
    const b = backupSchema.parse(
      JSON.parse(readFileSync(join(folder!, "backups", backups[0]), "utf8")),
    );
    expect(b.data).toEqual(fixture());
  });
  it("restores a complete validated backup atomically", () => {
    const d = open();
    d.commit(fixture(), 0);
    const backup = backupSchema.parse(makeBackup(emptyState()));
    d.commit(backup.data, 1, true);
    expect(d.load().data).toEqual(emptyState());
  });
  it("rejects malformed restore before touching existing state", () => {
    const d = open();
    d.commit(fixture(), 0);
    expect(() => d.commit({ accounts: [] }, 1, true)).toThrow();
    expect(d.load().data).toEqual(fixture());
  });
  it("does not rewrite monthly history during quick balance update", () => {
    const d = open();
    d.commit(fixture(), 0);
    const next = d.load().data;
    next.accounts[0].balance = 1;
    d.commit(next, 1);
    expect(d.load().data.snapshots).toEqual(fixture().snapshots);
  });
  it("enforces SQLite foreign keys independently of UI", () => {
    const d = open();
    expect(() =>
      d.db.prepare("INSERT INTO balance_snapshots(id,payload) VALUES(?,?)").run(
        "bad",
        JSON.stringify({
          id: "bad",
          accountId: "missing",
          monthId: "missing",
          balance: 1,
        }),
      ),
    ).toThrow();
  });
  it("enforces unique SQLite monthly records", () => {
    const d = open();
    d.commit(fixture(), 0);
    expect(() =>
      d.db
        .prepare("INSERT INTO monthly_records(id,payload) VALUES(?,?)")
        .run("dupe", JSON.stringify({ ...fixture().months[0], id: "dupe" })),
    ).toThrow();
  });
  it("stores SQL-like account titles as data", () => {
    const d = open();
    const s = emptyState();
    s.accounts = [{ ...account(), name: "'); DROP TABLE accounts;--" }];
    d.commit(s, 0);
    expect(d.load().data.accounts[0].name).toBe(s.accounts[0].name);
  });
  it("writes automatic local backups after successful saves", () => {
    const d = open();
    const s = fixture();
    s.settings.autoBackup = true;
    d.commit(s, 0);
    const files = readdirSync(join(folder!, "backups"));
    expect(files).toHaveLength(1);
    expect(
      backupSchema.parse(
        JSON.parse(readFileSync(join(folder!, "backups", files[0]), "utf8")),
      ).data,
    ).toEqual(s);
  });
  it("records partial debt settlements and preserves payment history", () => {
    const d = open();
    const s = fixture();
    s.debts.push({
      id: "d",
      title: "وام",
      type: "debt",
      initial: 100,
      remaining: 70,
      date: "1405/09/01",
      due: "",
      notes: "",
      includedInAssets: false,
    });
    s.payments.push({ id: "p", debtId: "d", date: "1405/09/02", amount: 30 });
    d.commit(s, 0);
    expect(d.load().data.debts[0].remaining).toBe(70);
    expect(d.load().data.payments).toHaveLength(1);
  });
});
