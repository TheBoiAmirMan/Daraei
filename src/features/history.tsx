import { lazy, Suspense, useState, type FormEvent } from "react";
import { Plus, Pencil, Trash2, Rows3 } from "lucide-react";
import { useData } from "../data/context";
import { type HistoricalRecord, newId } from "../domain/model";
import {
  financialHistory,
  annualHistory,
  historyConflict,
} from "../domain/history";
import {
  amount,
  digits,
  money,
  number,
  today,
  currentMonth,
  months,
  groupAmount,
} from "../lib/format";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import {
  Field,
  Empty,
  Panel,
  MoneyInput,
  financialTone,
} from "../components/common";
import { JalaliDateInput } from "../components/jalali-date";
import { jalaliMonthDays } from "../lib/jalali";

/** Shared entry point and dialogs for historical summary records. */
export function HistoryActions({
  year = "all",
  compact = false,
}: {
  year?: string;
  compact?: boolean;
}) {
  const { s, commit, busy } = useData();
  const [dialog, setDialog] = useState<"single" | "bulk">();
  const [period, setPeriod] = useState<"annual" | "monthly">("annual");
  const [more, setMore] = useState(false);
  const [bulkRows, setBulkRows] = useState([
    { year: year === "all" ? currentMonth().slice(0, 4) : year, assets: "" },
  ]);
  const [duplicate, setDuplicate] = useState<string>();
  const defaultYear = year === "all" ? currentMonth().slice(0, 4) : year;
  const annualDate = (y: number) =>
    y === Number(currentMonth().slice(0, 4))
      ? today()
      : `${y}/12/${jalaliMonthDays(y, 12)}`;

  async function saveSingle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const y = Number(digits(String(form.get("year"))));
    const month = period === "monthly" ? Number(form.get("month")) : null;
    const date =
      more && String(form.get("date") ?? "")
        ? digits(String(form.get("date")))
        : period === "monthly"
          ? `${y}/${String(month).padStart(2, "0")}/${jalaliMonthDays(y, month!)}`
          : annualDate(y);
    const existing = s.history.find(
      (r) =>
        r.date === date ||
        (r.period === period && r.year === y && r.month === month),
    );
    if (existing) {
      setDuplicate(
        `برای این تاریخ سابقه وجود دارد (${existing.date}). از بخش سوابق آن را ویرایش یا حذف کنید.`,
      );
      return;
    }
    if (historyConflict(s, date)) {
      setDuplicate(
        `برای ${date} ثبت ماهانهٔ تفصیلی وجود دارد؛ این ثبت در گزارش دارایی اولویت دارد.`,
      );
      return;
    }
    const optional = (key: string) =>
      String(form.get(key) ?? "").trim() === ""
        ? null
        : amount(form.get(key), false, "IRT");
    if (
      await commit((d) => {
        d.history.push({
          id: newId(),
          date,
          period,
          year: y,
          month,
          assets: amount(form.get("assets"), false, "IRT"),
          income: more ? optional("income") : null,
          expenses: more ? optional("expenses") : null,
          liabilities: more ? optional("liabilities") : null,
          receivables: more ? optional("receivables") : null,
          notes: more ? String(form.get("notes") ?? "") : "",
        });
      })
    )
      setDialog(undefined);
  }
  async function saveBulk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const parsed = bulkRows.map((row) => {
        const y = Number(digits(row.year));
        if (!Number.isInteger(y) || y < 1300 || y > 1499)
          throw new Error("سال را بین ۱۳۰۰ تا ۱۴۹۹ وارد کنید.");
        return {
          y,
          assets: amount(row.assets, false, "IRT"),
          date: annualDate(y),
        };
      });
      if (new Set(parsed.map((r) => r.y)).size !== parsed.length)
        throw new Error("سال تکراری را در جدول اصلاح کنید.");
      const found = parsed.find((r) =>
        s.history.some(
          (h) => h.date === r.date || (h.period === "annual" && h.year === r.y),
        ),
      );
      if (found) {
        setDuplicate(
          `برای سال ${number(found.y)} سابقه‌ای وجود دارد. ابتدا همان سابقه را ویرایش یا حذف کنید.`,
        );
        return;
      }
      if (
        await commit((d) => {
          d.history.push(
            ...parsed.map((r) => ({
              id: newId(),
              period: "annual" as const,
              year: r.y,
              month: null,
              date: r.date,
              assets: r.assets,
              income: null,
              expenses: null,
              liabilities: null,
              receivables: null,
              notes: "",
            })),
          );
        })
      )
        setDialog(undefined);
    } catch (e) {
      setDuplicate(
        e instanceof Error ? e.message : "اطلاعات جدول را بررسی کنید.",
      );
    }
  }
  return (
    <>
      <div
        className={`history-actions ${compact ? "history-actions-compact" : ""}`}
      >
        <Button
          variant="outline"
          onClick={() => {
            setPeriod("annual");
            setMore(false);
            setDuplicate(undefined);
            setDialog("single");
          }}
        >
          <Plus size={17} />
          ثبت دارایی گذشته
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setBulkRows([{ year: defaultYear, assets: "" }]);
            setDuplicate(undefined);
            setDialog("bulk");
          }}
        >
          <Rows3 size={17} />
          ثبت چند سال
        </Button>
      </div>
      {dialog === "single" && (
        <Modal title="ثبت دارایی گذشته" onClose={() => setDialog(undefined)}>
          <form onSubmit={saveSingle}>
            {compact && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setBulkRows([{ year: defaultYear, assets: "" }]);
                  setDuplicate(undefined);
                  setDialog("bulk");
                }}
              >
                <Rows3 size={17} />
                ثبت چند سال
              </Button>
            )}
            <div className="form-grid">
              <Field label="سال">
                <input
                  name="year"
                  inputMode="numeric"
                  defaultValue={defaultYear}
                  pattern="1[34][0-9]{2}"
                  required
                />
              </Field>
              <Field label="مجموع دارایی (تومان)">
                <MoneyInput name="assets" currencyCode="IRT" value={null} />
              </Field>
            </div>
            <details
              className="disclosure"
              onToggle={(e) => setMore(e.currentTarget.open)}
            >
              <summary>اطلاعات بیشتر (اختیاری)</summary>
              {more && (
                <>
                  <Field label="نوع ثبت">
                    <select
                      value={period}
                      onChange={(e) =>
                        setPeriod(e.target.value as typeof period)
                      }
                    >
                      <option value="annual">سالانه</option>
                      <option value="monthly">ماهانه</option>
                    </select>
                  </Field>
                  {period === "monthly" && (
                    <Field label="ماه">
                      <select name="month" defaultValue="1">
                        {months.map((m, i) => (
                          <option value={i + 1} key={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <Field label="تاریخ دلخواه (اختیاری)">
                    <JalaliDateInput name="date" value="" required={false} />
                  </Field>
                  <div className="form-grid">
                    {(
                      [
                        ["income", "درآمد کل"],
                        ["expenses", "مخارج کل"],
                        ["liabilities", "بدهی‌ها"],
                        ["receivables", "طلب‌ها"],
                      ] as const
                    ).map(([key, label]) => (
                      <Field label={`${label} (تومان)`} key={key}>
                        <MoneyInput
                          name={key}
                          currencyCode="IRT"
                          value={null}
                          required={false}
                        />
                      </Field>
                    ))}
                  </div>
                  <Field label="یادداشت">
                    <textarea name="notes" />
                  </Field>
                </>
              )}
            </details>
            {duplicate && <p className="warning">{duplicate}</p>}
            <Button disabled={busy}>ذخیره سابقه</Button>
          </form>
        </Modal>
      )}
      {dialog === "bulk" && (
        <Modal title="ثبت چند سال" onClose={() => setDialog(undefined)}>
          <form onSubmit={saveBulk}>
            <div className="bulk-history-table">
              <div className="bulk-history-head">
                <span>سال</span>
                <span>مجموع دارایی (تومان)</span>
                <span />
              </div>
              {bulkRows.map((row, i) => (
                <div className="bulk-history-row" key={i}>
                  <input
                    aria-label={`سال ${i + 1}`}
                    inputMode="numeric"
                    value={row.year}
                    onChange={(e) =>
                      setBulkRows((all) =>
                        all.map((r, n) =>
                          n === i ? { ...r, year: digits(e.target.value) } : r,
                        ),
                      )
                    }
                    required
                  />
                  <input
                    aria-label={`دارایی ${i + 1}`}
                    inputMode="numeric"
                    value={row.assets}
                    onChange={(e) =>
                      setBulkRows((all) =>
                        all.map((r, n) =>
                          n === i
                            ? {
                                ...r,
                                assets: groupAmount(
                                  digits(e.target.value).replace(
                                    /[^0-9,]/g,
                                    "",
                                  ),
                                ),
                              }
                            : r,
                        ),
                      )
                    }
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="حذف ردیف"
                    disabled={bulkRows.length === 1}
                    onClick={() =>
                      setBulkRows((all) => all.filter((_, n) => n !== i))
                    }
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                setBulkRows((all) => [...all, { year: "", assets: "" }])
              }
            >
              <Plus size={16} />
              افزودن سال
            </Button>
            {duplicate && <p className="warning">{duplicate}</p>}
            <Button disabled={busy}>ذخیره همه سوابق</Button>
          </form>
        </Modal>
      )}
    </>
  );
}

const HistoryChart = lazy(() => import("./history-chart"));

export function HistoricalTrend({ year }: { year: string }) {
  const { s } = useData();
  const rows = financialHistory(s, year);
  if (!rows.length) return <Empty title="برای این سال سابقه‌ای ثبت نشده" />;
  return (
    <Suspense fallback={<div className="chart" aria-busy="true" />}>
      <HistoryChart rows={rows} />
    </Suspense>
  );
}
export function HistorySummary({ year }: { year: string }) {
  const { s } = useData();
  const row = financialHistory(s, year).at(-1);
  if (!row) return null;
  return (
    <section className="historical-summary">
      <h2>
        آخرین وضعیت تاریخی · <bdi>{row.date}</bdi>
      </h2>
      <p className="muted">
        {row.source === "detailed"
          ? "ثبت تفصیلی ماهانه"
          : row.period === "annual"
            ? "خلاصه سالانه"
            : "خلاصه ماهانه"}{" "}
        · تومان · مستقل از موجودی زنده
      </p>
      <div className="summary-strip">
        <span>دارایی</span>
        <strong>{money(row.assets)}</strong>
        <span>
          بدهی: {money(row.liabilities)} · طلب: {money(row.receivables)}
        </span>
      </div>
      {row.source === "summary" && (
        <p className="form-note">
          درآمد دوره: {money(row.income)} · مخارج دوره: {money(row.expenses)}
        </p>
      )}
    </section>
  );
}

export function HistoryRecords({ year = "all" }: { year?: string }) {
  const { s, commit, busy } = useData();
  const [edit, setEdit] = useState<HistoricalRecord | null>();
  const [remove, setRemove] = useState<HistoricalRecord>();
  const [period, setPeriod] = useState<"monthly" | "annual">("annual");
  const summaries = s.history
    .filter((r) => year === "all" || String(r.year) === year)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
  const rows = financialHistory(s, year);
  const comparisons = annualHistory(s).filter(
    (r) => year === "all" || r.year === year,
  );
  const open = (record: HistoricalRecord | null) => {
    setPeriod(record?.period ?? "annual");
    setEdit(record);
  };
  return (
    <section>
      <Panel title="سوابق مالی" action={<HistoryActions year={year} />}>
        <p className="form-note">
          سوابق خلاصه با تومان ثبت می‌شوند و موجودی فعلی حساب‌ها را تغییر
          نمی‌دهند. تاریخ، زمان سنجش دارایی است؛ درآمد و مخارج به دورهٔ انتخابی
          مربوط‌اند.
        </p>
        {summaries.some((r) => historyConflict(s, r.date)) && (
          <p className="warning">
            در بعضی تاریخ‌ها خلاصه و ثبت تفصیلی هم‌زمان وجود دارند. فقط ثبت
            تفصیلی در روند دارایی نمایش داده می‌شود؛ خلاصه‌ها برای ویرایش در
            پایین نگه داشته شده‌اند.
          </p>
        )}
        {s.settings.currency !== "IRT" && (
          <p className="warning">
            ارز حساب‌ها تومان نیست؛ نمودار و جدول تاریخی فقط خلاصه‌های تومانی را
            نمایش می‌دهند. گزارش تفصیلی با ارز حساب‌ها جداست.
          </p>
        )}
        {!rows.length ? (
          <Empty title="سابقه‌ای برای این سال وجود ندارد" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>تاریخ</th>
                  <th>نوع سابقه</th>
                  <th>دارایی (تومان)</th>
                  <th>تغییر از ثبت قبلی</th>
                  <th>درآمد دوره</th>
                  <th>مخارج دوره</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.source + r.id}>
                    <td dir="ltr">{r.date}</td>
                    <td>
                      {r.source === "detailed"
                        ? "تفصیلی ماهانه"
                        : r.period === "annual"
                          ? "خلاصه سالانه"
                          : "خلاصه ماهانه"}
                    </td>
                    <td>{money(r.assets)}</td>
                    <td
                      className={financialTone(
                        i ? r.assets - rows[i - 1].assets : null,
                      )}
                    >
                      {i && r.assets > rows[i - 1].assets ? "+" : ""}
                      {money(i ? r.assets - rows[i - 1].assets : null)}
                    </td>
                    <td>{money(r.income)}</td>
                    <td>{money(r.expenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!!comparisons.length && (
          <details className="disclosure">
            <summary>مقایسه دارایی سال‌ها</summary>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>سال</th>
                    <th>آخرین تاریخ ثبت</th>
                    <th>دارایی</th>
                    <th>تغییر نسبت به سال قبل</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisons.map((r) => (
                    <tr key={r.year}>
                      <td>{number(Number(r.year))}</td>
                      <td dir="ltr">{r.latest.date}</td>
                      <td>{money(r.latest.assets)}</td>
                      <td className={financialTone(r.change)}>
                        {r.change !== null && r.change > 0 ? "+" : ""}
                        {money(r.change)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="form-note">
              مقایسه بر اساس آخرین ثبت هر سال است؛ تغییر دارایی درآمد یا سود
              نیست. تاریخ‌ها لزوماً پایان سال نیستند.
            </p>
          </details>
        )}
        <details className="disclosure">
          <summary>
            ویرایش خلاصه‌های ثبت‌شده ({number(summaries.length)})
          </summary>
          {summaries.map((r) => (
            <div className="history-record" key={r.id}>
              <div>
                <strong>
                  <bdi>{r.date}</bdi> ·{" "}
                  {r.period === "annual" ? "سالانه" : "ماهانه"}
                </strong>
                <p>{money(r.assets)}</p>
                {historyConflict(s, r.date) && (
                  <p className="warning">
                    در این تاریخ ثبت تفصیلی موجود است؛ خلاصه در گزارش محاسبه
                    نمی‌شود.
                  </p>
                )}
                {r.notes && <p className="muted">{r.notes}</p>}
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={"ویرایش سابقه " + r.date}
                onClick={() => open(r)}
              >
                <Pencil size={17} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={"حذف سابقه " + r.date}
                onClick={() => setRemove(r)}
              >
                <Trash2 size={17} />
              </Button>
            </div>
          ))}
        </details>
      </Panel>
      {edit !== undefined && (
        <Modal
          title={edit ? "ویرایش سابقه خلاصه" : "ثبت سابقه خلاصه"}
          onClose={() => setEdit(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const date = digits(String(f.get("date")));
              const optional = (key: string) =>
                String(f.get(key) ?? "").trim() === ""
                  ? null
                  : amount(f.get(key), false, "IRT");
              if (
                await commit((d) => {
                  const r: HistoricalRecord = {
                    id: edit?.id ?? newId(),
                    date,
                    period,
                    year: Number(date.slice(0, 4)),
                    month:
                      period === "monthly" ? Number(date.slice(5, 7)) : null,
                    assets: amount(f.get("assets"), false, "IRT"),
                    income: optional("income"),
                    expenses: optional("expenses"),
                    liabilities: optional("liabilities"),
                    receivables: optional("receivables"),
                    notes: String(f.get("notes") ?? ""),
                  };
                  const i = d.history.findIndex((x) => x.id === r.id);
                  if (i < 0) d.history.push(r);
                  else d.history[i] = r;
                })
              )
                setEdit(undefined);
            }}
          >
            <div className="form-grid">
              <Field label="دوره">
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as typeof period)}
                >
                  <option value="annual">سالانه</option>
                  <option value="monthly">ماهانه</option>
                </select>
              </Field>
              <Field label="تاریخ سنجش دارایی (شمسی)">
                <JalaliDateInput
                  name="date"
                  value={
                    edit?.date ?? (year === "all" ? today() : year + "/12/29")
                  }
                  required
                />
              </Field>
              <Field label="کل دارایی (تومان)">
                <MoneyInput
                  name="assets"
                  currencyCode="IRT"
                  value={edit?.assets ?? null}
                />
              </Field>
            </div>
            <p className="form-note">
              سال و ماه از تاریخ انتخاب‌شده مشخص می‌شوند. فقط تاریخ و دارایی
              لازم است.
            </p>
            <details className="disclosure" open={edit ? true : undefined}>
              <summary>جزئیات اختیاری</summary>
              <div className="form-grid">
                {(
                  [
                    ["income", "کل درآمد دوره"],
                    ["expenses", "کل مخارج دوره"],
                    ["liabilities", "کل بدهی‌ها در تاریخ ثبت"],
                    ["receivables", "کل طلب‌ها در تاریخ ثبت"],
                  ] as const
                ).map(([key, label]) => (
                  <Field label={label + " (تومان)"} key={key}>
                    <MoneyInput
                      name={key}
                      currencyCode="IRT"
                      value={edit?.[key] ?? null}
                      required={false}
                    />
                  </Field>
                ))}
              </div>
              <Field label="یادداشت">
                <textarea name="notes" defaultValue={edit?.notes} />
              </Field>
            </details>
            <Button disabled={busy}>ذخیره سابقه</Button>
          </form>
        </Modal>
      )}
      {remove && (
        <Modal
          title="حذف سابقه خلاصه"
          description={"سابقه " + remove.date + " حذف شود؟"}
          onClose={() => setRemove(undefined)}
        >
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              if (
                await commit((d) => {
                  d.history = d.history.filter((r) => r.id !== remove.id);
                })
              )
                setRemove(undefined);
            }}
          >
            تأیید حذف سابقه
          </Button>
        </Modal>
      )}
    </section>
  );
}
