import { useState, type ReactNode } from "react";
import { CheckCircle2, Save, CircleAlert } from "lucide-react";
import { FinancialYear } from "../components/financial-year";
import { Incomes } from "./incomes";
import { useData } from "../data/context";
import {
  adjustmentTypes,
  newId,
  now,
  type State,
  type Adjustment,
} from "../domain/model";
import {
  monthlyMetrics,
  previousMonth,
  receivedIncome,
  setMonthlyIncome,
} from "../domain/finance";
import { currentMonth, monthLabel, months, number } from "../lib/format";
import { Button } from "../components/ui/button";
import {
  Check,
  Empty,
  Field,
  financialTone,
  MoneyInput,
  PageHeading,
  Panel,
  Stat,
} from "../components/common";
export function Monthly({
  shortcut,
  year: selectedYear,
  setYear,
}: {
  shortcut?: ReactNode;
  year: string;
  setYear: (year: string) => void;
}) {
  const { s } = useData();
  const [month, setMonth] = useState("01");
  const year =
    selectedYear === "all" ? currentMonth().slice(0, 4) : selectedYear;
  const key = year + "-" + month;
  return (
    <>
      <PageHeading title="ثبت ماهانه" action={shortcut} />
      <div className="month-toolbar">
        <FinancialYear s={s} value={year} onChange={setYear} />
        <Field label="ماه">
          <select
            aria-label="ماه"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          >
            {months.map((m, i) => (
              <option key={m} value={String(i + 1).padStart(2, "0")}>
                {m}
              </option>
            ))}
          </select>
        </Field>
        <span className="badge">
          {s.months.find((m) => m.month === key)?.status === "final"
            ? "ثبت نهایی شده"
            : s.months.some((m) => m.month === key)
              ? "پیش‌نویس"
              : "ثبت نشده"}
        </span>
      </div>
      <div className="year-months" role="group" aria-label="ماه‌های سال مالی">
        {months.map((label, index) => {
          const value = String(index + 1).padStart(2, "0");
          const status = s.months.find(
            (r) => r.month === year + "-" + value,
          )?.status;
          return (
            <button
              type="button"
              key={value}
              aria-pressed={month === value}
              onClick={() => setMonth(value)}
            >
              <strong>{label}</strong>
              <small>
                {status === "final"
                  ? "نهایی"
                  : status === "draft"
                    ? "پیش‌نویس"
                    : "ثبت نشده"}
              </small>
            </button>
          );
        })}
      </div>
      {!s.accounts.length ? (
        <Empty
          title="ابتدا یک حساب بسازید"
          description="برای ثبت موجودی پایان ماه، حداقل یک حساب نیاز دارید."
        />
      ) : (
        <MonthlyForm key={key} monthKey={key} />
      )}
      <details className="disclosure">
        <summary>سوابق و مدیریت درآمدها</summary>
        <Incomes />
      </details>
    </>
  );
}
function MonthlyForm({ monthKey }: { monthKey: string }) {
  const { s, commit, busy, amount, money, unit } = useData();
  const existing = s.months.find((m) => m.month === monthKey);
  const last = s.months.find(
    (m) => m.month === previousMonth(monthKey) && m.status === "final",
  );
  const lastMetrics = monthlyMetrics(s, previousMonth(monthKey));
  const inc = s.incomes.filter((i) => i.month === monthKey);
  const initialSalary =
    receivedIncome(inc.filter((i) => i.type === "salary")) +
    inc
      .filter(
        (i) =>
          i.type === "salary" &&
          i.source === "monthly" &&
          i.status === "expected",
      )
      .reduce((n, i) => n + i.amount, 0);
  const initialOther =
    receivedIncome(inc.filter((i) => i.type !== "salary")) +
    inc
      .filter(
        (i) =>
          i.type !== "salary" &&
          i.source === "monthly" &&
          i.status === "expected",
      )
      .reduce((n, i) => n + i.amount, 0);
  const [adjustments, setAdjustments] = useState<
    Array<{
      id: string;
      type: Adjustment["type"];
      amount: number;
      notes: string;
    }>
  >(() => s.adjustments.filter((a) => a.monthId === existing?.id));
  const [preview, setPreview] = useState<ReturnType<
    typeof monthlyMetrics
  > | null>(null);
  const [previewError, setPreviewError] = useState("");
  function build(f: FormData, status: "draft" | "final"): State {
    const d = structuredClone(s),
      id = existing?.id ?? newId();
    d.months = d.months.filter((m) => m.id !== id);
    d.months.push({
      id,
      month: monthKey,
      status,
      notes: String(f.get("notes")),
      updatedAt: now(),
    });
    d.snapshots = d.snapshots.filter((x) => x.monthId !== id);
    for (const a of s.accounts)
      d.snapshots.push({
        id: newId(),
        monthId: id,
        accountId: a.id,
        balance: amount(f.get("balance-" + a.id)),
      });
    setMonthlyIncome(
      d,
      monthKey,
      amount(f.get("salary")),
      amount(f.get("other")),
    );
    if (status === "draft")
      for (const i of d.incomes)
        if (i.month === monthKey && i.source === "monthly")
          i.status = "expected";
    d.adjustments = d.adjustments.filter((a) => a.monthId !== id);
    for (const a of adjustments)
      d.adjustments.push({
        ...a,
        monthId: id,
        amount: amount(f.get("adjustment-" + a.id), true),
      });
    return d;
  }
  function updatePreview(form: HTMLFormElement) {
    try {
      const d = build(new FormData(form), "final");
      setPreview(monthlyMetrics(d, monthKey));
      setPreviewError("");
    } catch (e) {
      setPreview(null);
      setPreviewError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <form
      className="monthly-layout"
      onChange={(e) => updatePreview(e.currentTarget)}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const submit = (e.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement;
        const status = submit?.value === "draft" ? "draft" : "final";
        if (
          await commit((d) => {
            const next = build(f, status);
            if (status === "final" && f.has("sync")) {
              if (
                s.months.some((m) => m.status === "final" && m.month > monthKey)
              )
                throw new Error(
                  "موجودی فعلی از یک ماه قدیمی به‌روزرسانی نمی‌شود.",
                );
              for (const a of next.accounts) {
                a.balance = amount(f.get("balance-" + a.id));
                a.updatedAt = now();
              }
            }
            Object.assign(d, next);
          })
        ) {
          setPreview(null);
        }
      }}
    >
      <div className="monthly-fields">
        <Panel
          title="موجودی پایان ماه"
          subtitle={
            last
              ? `مقایسه با ${monthLabel(last.month)}`
              : "ماه قبل ثبت نشده؛ برآورد مخارج نامشخص خواهد بود."
          }
        >
          <div className="balance-fields">
            {s.accounts.map((a) => {
              const snap = s.snapshots.find(
                (x) => x.monthId === existing?.id && x.accountId === a.id,
              );
              const prev = s.snapshots.find(
                (x) => x.monthId === last?.id && x.accountId === a.id,
              );
              return (
                <div className="balance-field" key={a.id}>
                  <div>
                    <span
                      className="color-dot"
                      style={{ background: a.color }}
                    />
                    {a.name}
                    {!a.active && <small> (غیرفعال)</small>}
                    <small>ماه قبل: {money(prev?.balance)}</small>
                  </div>
                  <Field label={unit}>
                    <MoneyInput
                      name={"balance-" + a.id}
                      value={snap?.balance ?? a.balance}
                    />
                  </Field>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel
          title="درآمد این ماه"
          subtitle="مجموع دریافتی‌ها را وارد کنید؛ درآمدهای مستقل قبلی دوباره جمع نمی‌شوند."
        >
          {s.settings.expectedSalary > 0 && (
            <p className="form-note">
              حقوق مورد انتظار: {money(s.settings.expectedSalary)}
            </p>
          )}
          <div className="form-grid">
            <Field label={"کل حقوق دریافتی (" + unit + ")"}>
              <MoneyInput name="salary" value={initialSalary} />
            </Field>
            <Field label={"کل سایر درآمدها (" + unit + ")"}>
              <MoneyInput name="other" value={initialOther} />
            </Field>
          </div>
          <p className="form-note">
            درآمد تجمیعیِ پیش‌نویس تا ثبت نهایی در درآمد واقعی محاسبه نمی‌شود.
          </p>
        </Panel>
        <details className="disclosure">
          <summary>تعدیلات مالی (اختیاری)</summary>
          <Panel
            title="تعدیلات مالی"
            action={
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setAdjustments((a) => [
                    ...a,
                    { id: newId(), type: "valuation", amount: 0, notes: "" },
                  ])
                }
              >
                افزودن تعدیل
              </Button>
            }
          >
            {adjustments.length === 0 ? (
              <p className="muted">
                اگر فقط درآمد و هزینه داشته‌اید، این بخش را خالی بگذارید.
              </p>
            ) : (
              adjustments.map((a, i) => (
                <div className="adjustment-row" key={a.id}>
                  <select
                    aria-label="نوع تعدیل"
                    value={a.type}
                    onChange={(e) =>
                      setAdjustments((rows) =>
                        rows.map((r, j) =>
                          i === j
                            ? {
                                ...r,
                                type: e.target.value as Adjustment["type"],
                              }
                            : r,
                        ),
                      )
                    }
                  >
                    {Object.entries(adjustmentTypes).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <MoneyInput
                    label={"مبلغ تعدیل (" + unit + ")"}
                    name={"adjustment-" + a.id}
                    value={a.amount}
                  />
                  <input
                    aria-label="توضیح تعدیل"
                    placeholder="توضیح"
                    value={a.notes}
                    onChange={(e) =>
                      setAdjustments((rows) =>
                        rows.map((r, j) =>
                          i === j ? { ...r, notes: e.target.value } : r,
                        ),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setAdjustments((rows) =>
                        rows.filter((r) => r.id !== a.id),
                      )
                    }
                  >
                    حذف
                  </Button>
                </div>
              ))
            )}
            <p className="form-note">
              اثر تعدیل را با علامت وارد کنید: وام دریافتی مثبت، بازپرداخت اصل
              وام و قرض دادن منفی. انتقال بین حساب‌های خودتان صفر است. تغییر
              محدوده حساب‌ها را نیز تعدیل کنید.
            </p>
          </Panel>
        </details>
        <Panel title="یادداشت ماه">
          <textarea
            name="notes"
            defaultValue={existing?.notes}
            placeholder="یادداشت"
          />
          <Check
            name="sync"
            label="پس از ثبت نهایی، موجودی فعلی حساب‌ها نیز به‌روز شود"
            checked={
              monthKey === currentMonth() &&
              !s.months.some((m) => m.status === "final" && m.month > monthKey)
            }
          />
        </Panel>
      </div>
      <aside className="monthly-preview">
        <Panel title="پیش‌نمایش این ماه" subtitle={monthLabel(monthKey)}>
          <p className="muted">موجودی پایان ماه قبل</p>
          <strong>{money(lastMetrics.closing)}</strong>
          <Button
            type="button"
            variant="outline"
            onClick={(e) => updatePreview(e.currentTarget.form!)}
          >
            محاسبه پیش‌نمایش
          </Button>
          {previewError && <p className="warning">{previewError}</p>}
          {preview && (
            <>
              <Stat
                label="درآمد کل"
                value={preview.income}
                hint="فقط دریافتی‌های واقعی"
              />
              <Stat
                label="مخارج برآوردی"
                value={preview.expenses}
                hint="ابتدای ماه + درآمد + تعدیل − پایان ماه"
              />
              <Stat
                label="پس‌انداز برآوردی"
                value={preview.savings}
                hint="درآمد − مخارج برآوردی"
                signed
              />
              <p>
                تغییر موجودی:{" "}
                <strong className={financialTone(preview.change)}>
                  {money(preview.change)}
                </strong>
              </p>
              <p>
                نرخ پس‌انداز:{" "}
                {preview.rate === null ? "نامشخص" : number(preview.rate) + "٪"}
              </p>
              {preview.expenses !== null && preview.expenses < 0 && (
                <p className="warning">
                  <CircleAlert size={16} />
                  مخارج منفی است؛ درآمدها و تعدیلات را بررسی کنید.
                </p>
              )}
            </>
          )}
          <div className="save-actions">
            <Button type="submit" value="final" disabled={busy}>
              <CheckCircle2 size={17} />
              {existing?.status === "final"
                ? "ذخیره ویرایش ماه"
                : "ثبت نهایی ماه"}
            </Button>
            <Button
              type="submit"
              value="draft"
              variant="outline"
              disabled={busy || existing?.status === "final"}
            >
              <Save size={16} />
              ذخیره پیش‌نویس
            </Button>
          </div>
          <p className="form-note">
            ثبت نهایی مجدد، همان ماه را ویرایش می‌کند. ماه تکراری ساخته نمی‌شود.
          </p>
        </Panel>
      </aside>
    </form>
  );
}
