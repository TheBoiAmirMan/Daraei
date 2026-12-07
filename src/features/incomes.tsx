import { useState } from "react";
import { Plus, Pencil, Trash2, Check } from "lucide-react";
import { useData } from "../data/context";
import { incomeTypes, newId, type Income } from "../domain/model";
import { receivedIncome, previousMonth } from "../domain/finance";
import { currentMonth, digits, monthLabel, today, number } from "../lib/format";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import { JalaliDateInput } from "../components/jalali-date";
import {
  Empty,
  Field,
  MoneyInput,
  PageHeading,
  Panel,
  Stat,
} from "../components/common";
export function Incomes() {
  const { s, commit, busy, amount, money, unit } = useData();
  const [edit, setEdit] = useState<Income | null | undefined>();
  const [remove, setRemove] = useState<Income>();
  const [year, setYear] = useState(currentMonth().slice(0, 4));
  const rows = s.incomes
    .filter((i) => i.month.startsWith(year))
    .sort((a, b) => b.month.localeCompare(a.month));
  const received = rows.filter((i) => i.status === "received");
  const monthCount = new Set([
    ...s.months
      .filter((m) => m.status === "final" && m.month.startsWith(year))
      .map((m) => m.month),
    ...received.map((i) => i.month),
  ]).size;
  const byMonth = [...new Set(received.map((i) => i.month))].map((m) =>
    receivedIncome(received.filter((i) => i.month === m)),
  );
  const key = currentMonth(),
    previous = previousMonth(key);
  const hasData = (m: string) =>
    s.months.some((r) => r.month === m && r.status === "final") ||
    s.incomes.some((i) => i.month === m && i.status === "received");
  const delta =
    hasData(key) && hasData(previous)
      ? receivedIncome(s.incomes.filter((i) => i.month === key)) -
        receivedIncome(s.incomes.filter((i) => i.month === previous))
      : null;
  return (
    <>
      <PageHeading
        title="درآمدها"
        description="حقوق و درآمدهای دیگر، مستقل از تغییر موجودی حساب‌ها."
        action={
          <Button onClick={() => setEdit(null)}>
            <Plus size={18} />
            ثبت درآمد
          </Button>
        }
      />
      <div className="filter-row">
        <Field label="سال شمسی">
          <input
            value={year}
            onChange={(e) => setYear(digits(e.target.value))}
            inputMode="numeric"
          />
        </Field>
        <span className="muted">
          حقوق مورد انتظار ماهانه: {money(s.settings.expectedSalary)}
        </span>
      </div>
      <div className="stats-grid">
        <Stat
          label="درآمد کل سال"
          value={receivedIncome(received)}
          hint="فقط درآمد دریافت‌شده"
          accent
        />
        <Stat
          label="حقوق دریافتی سال"
          value={receivedIncome(received.filter((i) => i.type === "salary"))}
          hint="حقوق مورد انتظار محاسبه نمی‌شود"
        />
        <Stat
          label="سایر درآمدهای سال"
          value={receivedIncome(received.filter((i) => i.type !== "salary"))}
          hint="پروژه، پاداش و درآمد جانبی"
        />
        <Stat
          label="میانگین درآمد ماهانه"
          value={monthCount ? receivedIncome(received) / monthCount : null}
          hint={`بر مبنای ${number(monthCount)} ماه دارای اطلاعات`}
        />
      </div>
      <p className="muted">
        بیشترین درآمد ماهانه:{" "}
        {money(byMonth.length ? Math.max(...byMonth) : null)}
        {" · "}تغییر درآمد این ماه نسبت به ماه قبل: {money(delta)}
      </p>
      <Panel
        title="تاریخچه درآمدها"
        subtitle="درآمدهای ثبت ماهانه نیز در همین فهرست قرار دارند."
      >
        {!rows.length ? (
          <Empty
            title="هنوز درآمدی برای این سال ثبت نشده"
            action={
              <Button variant="outline" onClick={() => setEdit(null)}>
                اولین درآمد
              </Button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>عنوان</th>
                  <th>نوع</th>
                  <th>ماه</th>
                  <th>مبلغ</th>
                  <th>وضعیت</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <strong>{i.title}</strong>
                      <small>
                        {i.date}
                        {i.source === "monthly" ? " · ثبت ماهانه" : ""}
                      </small>
                    </td>
                    <td>{incomeTypes[i.type]}</td>
                    <td>{monthLabel(i.month)}</td>
                    <td className="numeric">{money(i.amount)}</td>
                    <td>
                      <span
                        className={`badge ${i.status === "received" ? "success" : "pending"}`}
                      >
                        {i.status === "received" ? "دریافت‌شده" : "مورد انتظار"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {i.status === "expected" &&
                          i.source === "individual" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="دریافت شد"
                              onClick={() =>
                                commit((d) => {
                                  d.incomes.find((x) => x.id === i.id)!.status =
                                    "received";
                                })
                              }
                            >
                              <Check size={16} />
                            </Button>
                          )}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`ویرایش ${i.title}`}
                          onClick={() => setEdit(i)}
                        >
                          <Pencil size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`حذف ${i.title}`}
                          onClick={() => setRemove(i)}
                        >
                          <Trash2 size={15} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {edit !== undefined && (
        <Modal
          title={edit ? "ویرایش درآمد" : "درآمد جدید"}
          description="ثبت درآمد، موجودی حساب را خودکار تغییر نمی‌دهد؛ موجودی را جداگانه به‌روز کنید."
          onClose={() => setEdit(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                await commit((d) => {
                  const i: Income = {
                    id: edit?.id ?? newId(),
                    title: String(f.get("title")),
                    amount: amount(f.get("amount")),
                    type: f.get("type") as Income["type"],
                    date: digits(String(f.get("date"))),
                    month: digits(String(f.get("month"))),
                    status: f.get("status") as Income["status"],
                    notes: String(f.get("notes")),
                    source: edit?.source ?? "individual",
                  };
                  const n = d.incomes.findIndex((x) => x.id === i.id);
                  if (n < 0) d.incomes.push(i);
                  else d.incomes[n] = i;
                })
              )
                setEdit(undefined);
            }}
          >
            <div className="form-grid">
              <Field label="عنوان">
                <input
                  name="title"
                  defaultValue={edit?.title}
                  required
                  autoFocus
                />
              </Field>
              <Field label={"مبلغ (" + unit + ")"}>
                <MoneyInput name="amount" value={edit?.amount} />
              </Field>
              <Field label="نوع درآمد">
                <select
                  name="type"
                  defaultValue={edit?.type ?? "salary"}
                  disabled={edit?.source === "monthly"}
                >
                  {Object.entries(incomeTypes).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
                {edit?.source === "monthly" && (
                  <input type="hidden" name="type" value={edit.type} />
                )}
              </Field>
              <Field label="ماه مربوطه (۱۴۰۵-۰۹)">
                <input
                  name="month"
                  dir="ltr"
                  defaultValue={edit?.month ?? currentMonth()}
                  readOnly={edit?.source === "monthly"}
                  required
                />
              </Field>
              <Field label="تاریخ دریافت (۱۴۰۵/۰۹/۱۴)">
                <JalaliDateInput
                  name="date"
                  value={edit?.date ?? today()}
                  required
                />
              </Field>
              <Field label="وضعیت">
                <select
                  name="status"
                  defaultValue={edit?.status ?? "received"}
                  disabled={edit?.source === "monthly"}
                >
                  <option value="received">دریافت‌شده</option>
                  <option value="expected">مورد انتظار</option>
                </select>
                {edit?.source === "monthly" && (
                  <input type="hidden" name="status" value={edit.status} />
                )}
              </Field>
            </div>
            <Field label="توضیحات">
              <textarea name="notes" defaultValue={edit?.notes} />
            </Field>
            <Button disabled={busy}>ذخیره درآمد</Button>
          </form>
        </Modal>
      )}
      {remove && (
        <Modal
          title="حذف درآمد"
          description={`«${remove.title}» حذف شود؟ گزارش‌ها دوباره محاسبه خواهند شد.`}
          onClose={() => setRemove(undefined)}
        >
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              if (
                await commit((d) => {
                  d.incomes = d.incomes.filter((i) => i.id !== remove.id);
                })
              )
                setRemove(undefined);
            }}
          >
            تأیید حذف درآمد
          </Button>
        </Modal>
      )}
    </>
  );
}
