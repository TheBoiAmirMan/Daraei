import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  stateSchema,
  emptyState,
  makeBackup,
  type State,
} from "../src/domain/model";
const tables = [
  ["accounts", "accounts"],
  ["months", "monthly_records"],
  ["snapshots", "balance_snapshots"],
  ["incomes", "incomes"],
  ["adjustments", "financial_adjustments"],
  ["debts", "debts"],
  ["payments", "debt_payments"],
  ["wishes", "wishlist_items"],
  ["history", "historical_records"],
] as const;
export class LocalDatabase {
  db: DatabaseSync;
  constructor(public path: string) {
    mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    const version = Number(
      this.db.prepare("PRAGMA user_version").get()!.user_version,
    );
    if (version > 3) {
      this.db.close();
      throw new Error("این پایگاه داده متعلق به نسخه جدیدتری از دارایی است.");
    }
    this.db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    if (version === 0)
      this.db.exec(
        readFileSync(
          new URL("../src-tauri/migrations/001_initial.sql", import.meta.url),
          "utf8",
        ),
      );
    if (version < 2)
      this.db.exec(
        readFileSync(
          new URL("../src-tauri/migrations/002_currency.sql", import.meta.url),
          "utf8",
        ),
      );
    if (version < 3)
      this.db.exec(
        readFileSync(
          new URL("../src-tauri/migrations/003_history.sql", import.meta.url),
          "utf8",
        ),
      );
    this.db.exec("PRAGMA foreign_keys = ON");
  }
  load() {
    const data = emptyState();
    for (const [key, table] of tables)
      (data[key] as unknown[]) = this.db
        .prepare(`SELECT payload FROM ${table} ORDER BY rowid`)
        .all()
        .map((r) => JSON.parse(r.payload as string));
    const settings = this.db
      .prepare("SELECT payload FROM settings WHERE id=1")
      .get();
    if (settings) data.settings = JSON.parse(settings.payload as string);
    const revision = Number(
      this.db.prepare("SELECT revision FROM metadata WHERE id=1").get()!
        .revision,
    );
    return { data: stateSchema.parse(data), revision, path: this.path };
  }
  commit(input: unknown, revision: number, restore = false) {
    const data = stateSchema.parse(input);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const current = this.load();
      if (revision !== current.revision)
        throw new Error(
          "اطلاعات در پنجره دیگری تغییر کرده است. برنامه را دوباره بارگذاری کنید.",
        );
      if (restore)
        this.backup(
          current.data,
          join(dirname(this.path), "backups"),
          "before-restore",
        );
      for (const [, table] of [...tables].reverse())
        this.db.exec(`DELETE FROM ${table}`);
      for (const [key, table] of tables) {
        const insert = this.db.prepare(
          `INSERT INTO ${table}(id,payload) VALUES(?,?)`,
        );
        for (const row of data[key]) insert.run(row.id, JSON.stringify(row));
      }
      this.db
        .prepare("INSERT OR REPLACE INTO settings(id,payload) VALUES(1,?)")
        .run(JSON.stringify(data.settings));
      this.db.exec("UPDATE metadata SET revision=revision+1 WHERE id=1");
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
    let warning: string | undefined;
    if (data.settings.autoBackup) {
      try {
        this.backup(
          data,
          data.settings.backupPath || join(dirname(this.path), "backups"),
          "auto",
        );
      } catch {
        warning =
          "اطلاعات ذخیره شد، اما پشتیبان خودکار ساخته نشد. مسیر پوشه را بررسی کنید.";
      }
    }
    return { ...this.load(), warning };
  }
  backup(data: State, folder: string, prefix: string) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(
      join(folder, `${prefix}-${Date.now()}-${crypto.randomUUID()}.json`),
      JSON.stringify(makeBackup(data), null, 2),
      { flag: "wx" },
    );
  }
  close() {
    this.db.close();
  }
}
