import { useState, useEffect } from "react";
import {
  Download,
  Upload,
  FolderOpen,
  Database,
  Sun,
  Moon,
  Monitor,
  Trash2,
  FileSpreadsheet,
} from "lucide-react";
import { useData } from "../data/context";
import {
  backupSchema,
  emptyState,
  makeBackup,
  type State,
} from "../domain/model";
import { currencies, currencyLabel, dateLabel, number } from "../lib/format";
import { changeCurrency } from "../domain/currency";
import { repository } from "../data/repository";
import { csvReport, exportExcel } from "../data/exports";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import {
  Check,
  Field,
  MoneyInput,
  PageHeading,
  Panel,
} from "../components/common";
export function Settings() {
  const [systemTheme, setSystemTheme] = useState(
    () => localStorage.getItem("daraei-system-theme") === "true",
  );
  function selectTheme(system: boolean) {
    localStorage.setItem("daraei-system-theme", String(system));
    setSystemTheme(system);
    window.dispatchEvent(new Event("daraei-theme"));
  }
  const { s, path, commit, busy, notify, amount, unit, currency } = useData();
  const [restore, setRestore] = useState<{ data: State; date: string }>();
  const [erase, setErase] = useState(false);
  const [currencyPending, setCurrencyPending] = useState<string>();
  const [confirmation, setConfirmation] = useState("");
  const [backupPath, setBackupPath] = useState(s.settings.backupPath);
  useEffect(
    () => setBackupPath(s.settings.backupPath),
    [s.settings.backupPath],
  );
  const [exporting, setExporting] = useState(false);
  async function run(action: () => Promise<unknown>) {
    setExporting(true);
    try {
      const result = await action();
      if (result !== false) notify("فایل خروجی آماده شد.");
    } catch {
      notify("تهیه فایل انجام نشد. مسیر و مجوز دسترسی را بررسی کنید.");
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <PageHeading title="تنظیمات" />
      <div className="settings-layout">
        <section className="settings-group">
          <h2>ظاهر</h2>{" "}
          <Panel title="ظاهر">
            <div className="theme-options">
              <button
                disabled={busy}
                className={
                  !systemTheme && s.settings.theme === "dark" ? "active" : ""
                }
                onClick={() => {
                  selectTheme(false);
                  void commit((d) => {
                    d.settings.theme = "dark";
                  });
                }}
              >
                <Moon size={24} />
                <span>تاریک</span>
              </button>
              <button
                disabled={busy}
                className={
                  !systemTheme && s.settings.theme === "light" ? "active" : ""
                }
                onClick={() => {
                  selectTheme(false);
                  void commit((d) => {
                    d.settings.theme = "light";
                  });
                }}
              >
                <Sun size={24} />
                <span>روشن</span>
              </button>
              <button
                disabled={busy}
                className={systemTheme ? "active" : ""}
                onClick={() => selectTheme(true)}
              >
                <Monitor size={24} />
                <span>سیستم</span>
              </button>
            </div>
          </Panel>
        </section>
        <section className="settings-group">
          <h2>تنظیمات مالی</h2>{" "}
          <Panel title="تنظیمات مالی">
            <form
              key={`finance-${currency}-${s.settings.reserve}-${s.settings.commitments}-${s.settings.expectedSalary}`}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                await commit((d) => {
                  d.settings.reserve = amount(f.get("reserve"));
                  d.settings.commitments = amount(f.get("commitments"));
                  d.settings.expectedSalary = amount(f.get("salary"));
                });
              }}
            >
              <Field
                label={"ذخیره محافظت‌شده در حساب‌های قابل خرج (" + unit + ")"}
                hint="مبالغ حساب‌های خارج از بودجه را دوباره اینجا وارد نکنید."
              >
                <MoneyInput name="reserve" value={s.settings.reserve} />
              </Field>
              <Field label={"تعهدات و هزینه‌های ضروری پیش رو (" + unit + ")"}>
                <MoneyInput name="commitments" value={s.settings.commitments} />
              </Field>
              <Field
                label={"حقوق مورد انتظار ماهانه (" + unit + ")"}
                hint="این مبلغ تا ثبت دریافت، در درآمد واقعی لحاظ نمی‌شود."
              >
                <MoneyInput name="salary" value={s.settings.expectedSalary} />
              </Field>
              <Button disabled={busy}>ذخیره قواعد مالی</Button>
            </form>
          </Panel>
          <Panel
            title="حساب‌های قابل استفاده برای خرید"
            subtitle="فقط حساب‌هایی که نقدشونده هستند و انتخاب کرده‌اید، در بودجه خرید قرار می‌گیرند."
          >
            <div className="spendable-list">
              {s.accounts.length ? (
                s.accounts.map((a) => (
                  <label key={a.id} className="check">
                    <input
                      type="checkbox"
                      checked={a.spendable}
                      disabled={busy || !a.liquid || !a.active}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        void commit((d) => {
                          d.accounts.find((x) => x.id === a.id)!.spendable =
                            checked;
                        });
                      }}
                    />
                    <span>
                      {a.name}
                      {!a.liquid ? " · غیرنقدشونده" : ""}
                      {!a.active ? " · غیرفعال" : ""}
                    </span>
                  </label>
                ))
              ) : (
                <p className="muted">هنوز حسابی ایجاد نشده است.</p>
              )}
            </div>
          </Panel>
          <Panel
            title="واحد پول"
            subtitle="این واحد برای همه حساب‌ها، مبالغ و گزارش‌ها استفاده می‌شود."
          >
            <form
              key={currency}
              onSubmit={async (e) => {
                e.preventDefault();
                const next = String(
                  new FormData(e.currentTarget).get("currency"),
                );
                if (next === currency) return;
                const settings = s.settings;
                if (
                  s.accounts.length ||
                  s.incomes.length ||
                  s.debts.length ||
                  s.wishes.length ||
                  settings.reserve ||
                  settings.commitments ||
                  settings.expectedSalary
                )
                  setCurrencyPending(next);
                else await commit((d) => changeCurrency(d, next));
              }}
            >
              <Field label="ارز پایه">
                <select name="currency" defaultValue={currency}>
                  {currencies.map((code) => (
                    <option key={code} value={code}>
                      {currencyLabel(code)} · {code}
                    </option>
                  ))}
                </select>
              </Field>
              <Button disabled={busy}>ذخیره واحد پول</Button>
            </form>
          </Panel>
        </section>
        <section className="settings-group">
          <h2>اطلاعات و پشتیبان‌گیری</h2>{" "}
          <Panel title="اطلاعات و پشتیبان‌گیری">
            <div className="about-row">
              <Database size={20} />
              <span>محل ذخیره دیتابیس</span>
            </div>
            <code className="path" dir="ltr">
              {path}
            </code>
            <div className="export-actions">
              <Button
                variant="outline"
                disabled={exporting}
                onClick={() =>
                  run(() =>
                    repository.exportFile(
                      "daraei-backup.json",
                      JSON.stringify(makeBackup(s), null, 2),
                    ),
                  )
                }
              >
                <Download size={17} />
                پشتیبان کامل JSON
              </Button>
              <Button
                variant="outline"
                disabled={exporting}
                onClick={() => run(() => exportExcel(s))}
              >
                <FileSpreadsheet size={17} />
                خروجی اکسل
              </Button>
              <Button
                variant="outline"
                disabled={exporting}
                onClick={() =>
                  run(() =>
                    repository.exportFile("daraei-monthly.csv", csvReport(s)),
                  )
                }
              >
                <Download size={17} />
                گزارش ماهانه CSV
              </Button>
              <label className="button outline import-label">
                <Upload size={17} />
                بازیابی پشتیبان
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    try {
                      if (file.size > 20 * 1024 * 1024) throw new Error("size");
                      const b = backupSchema.parse(
                        JSON.parse(await file.text()),
                      );
                      setRestore({ data: b.data, date: b.exportedAt });
                    } catch {
                      notify(
                        "پشتیبان معتبر نیست؛ نسخه، ساختار، تاریخ‌ها و ارتباط داده‌ها را بررسی کنید.",
                      );
                    }
                  }}
                />
              </label>
            </div>
            <p className="form-note">فایل پشتیبان رمزگذاری نشده است.</p>
          </Panel>
          <Panel
            title="پشتیبان‌گیری خودکار"
            subtitle="پس از هر ذخیره موفق، یک فایل JSON محلی ساخته می‌شود."
          >
            <form
              key={`backup-${s.settings.autoBackup}-${s.settings.backupPath}`}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                await commit((d) => {
                  d.settings.autoBackup = f.has("auto");
                  d.settings.backupPath = backupPath;
                });
              }}
            >
              <Check
                name="auto"
                label="پشتیبان‌گیری خودکار فعال باشد"
                checked={s.settings.autoBackup}
              />
              <Field
                label="پوشه پشتیبان"
                hint="اگر خالی باشد، زیرپوشه backups کنار دیتابیس استفاده می‌شود."
              >
                <div className="input-action">
                  <input
                    value={backupPath}
                    dir="ltr"
                    readOnly
                    placeholder="پوشه پیش‌فرض برنامه"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="انتخاب پوشه پشتیبان"
                    onClick={async () => {
                      try {
                        const p = await repository.chooseBackupDirectory();
                        if (p) setBackupPath(p);
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                  >
                    <FolderOpen size={18} />
                  </Button>
                </div>
              </Field>
              <Button disabled={busy}>ذخیره پشتیبان‌گیری</Button>
            </form>
          </Panel>
        </section>
        <section className="settings-group">
          <h2>درباره برنامه</h2>{" "}
          <Panel title="درباره برنامه">
            <img
              className="brand-type"
              src="/brand/logo-wordmark.webp"
              alt="دارایی"
            />
          </Panel>
        </section>{" "}
        <details className="disclosure danger-zone">
          <summary>حذف اطلاعات</summary>{" "}
          <Button
            variant="destructive"
            onClick={() => {
              setErase(true);
              setConfirmation("");
            }}
          >
            <Trash2 size={16} />
            حذف تمام اطلاعات
          </Button>
        </details>
      </div>
      {currencyPending && (
        <Modal
          title="تغییر واحد پول"
          description={`همه مبالغ ثبت‌شده با همان عدد به ${currencyLabel(currencyPending)} نمایش داده می‌شوند. نرخ تبدیل اعمال نمی‌شود.`}
          onClose={() => setCurrencyPending(undefined)}
        >
          <Button
            disabled={busy}
            onClick={async () => {
              if (await commit((d) => changeCurrency(d, currencyPending)))
                setCurrencyPending(undefined);
            }}
          >
            تأیید تغییر واحد پول
          </Button>
        </Modal>
      )}
      {restore && (
        <Modal
          title="بازیابی اطلاعات از پشتیبان"
          description="بازیابی کامل، اطلاعات فعلی را با محتوای فایل جایگزین می‌کند."
          onClose={() => setRestore(undefined)}
        >
          <div className="restore-summary">
            <p>تاریخ فایل: {dateLabel(restore.date)}</p>
            <p>
              {number(restore.data.accounts.length)} حساب ·{" "}
              {number(restore.data.months.length)} ماه ·{" "}
              {number(restore.data.incomes.length)} درآمد
            </p>
            <p>
              {number(restore.data.debts.length)} تعهد ·{" "}
              {number(restore.data.wishes.length)} خرید
            </p>
          </div>
          <p className="form-note">
            نسخه‌ای از اطلاعات فعلی پیش از جایگزینی در پوشه backups کنار دیتابیس
            ذخیره می‌شود. در صورت خطا، تغییرات پایگاه داده بازگردانده می‌شوند.
          </p>
          <Button
            disabled={busy}
            onClick={async () => {
              if (await commit((d) => Object.assign(d, restore.data), true))
                setRestore(undefined);
            }}
          >
            تأیید جایگزینی و بازیابی
          </Button>
        </Modal>
      )}
      {erase && (
        <Modal
          title="حذف تمام اطلاعات"
          description="این کار حساب‌ها، سوابق، درآمدها و تنظیمات را پاک می‌کند. ابتدا پشتیبان خودکار ایمنی ساخته می‌شود."
          onClose={() => setErase(false)}
        >
          <Field label="برای تأیید، کلمه «دارایی» را وارد کنید">
            <input
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </Field>
          <Button
            variant="destructive"
            disabled={confirmation !== "دارایی" || busy}
            onClick={async () => {
              if (await commit((d) => Object.assign(d, emptyState()), true))
                setErase(false);
            }}
          >
            تأیید نهایی حذف همه اطلاعات
          </Button>
        </Modal>
      )}
    </>
  );
}
