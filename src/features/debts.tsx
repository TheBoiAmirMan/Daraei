import { useState } from "react";
import { Plus, Pencil, History, HandCoins } from "lucide-react";
import { useData } from "../data/context";
import { newId, type Debt } from "../domain/model";
import { digits, today } from "../lib/format";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import { JalaliDateInput } from "../components/jalali-date";
import {
  Check,
  Empty,
  Field,
  MoneyInput,
  PageHeading,
  Panel,
  Stat,
} from "../components/common";
export function Debts() {
  const { s, commit, busy, amount, money, unit } = useData();
  const [edit, setEdit] = useState<Debt | null | undefined>();
  const [section, setSection] = useState<Debt["type"]>("debt");
  const [pay, setPay] = useState<Debt>();
  const [history, setHistory] = useState<Debt>();
  const totals = (type: Debt["type"]) =>
    s.debts.filter((d) => d.type === type).reduce((n, d) => n + d.remaining, 0);
  return (
    <>
      <PageHeading
        title="بدهی و طلب"
        action={
          <Button onClick={() => setEdit(null)}>
            <Plus size={18} />
            ثبت بدهی یا طلب
          </Button>
        }
      />
      <div className="stats-grid two">
        <Stat label="بدهی باقی‌مانده" value={totals("debt")} />
        <Stat label="طلب باقی‌مانده" value={totals("receivable")} accent />
      </div>
      <p className="form-note">
        اثر نقدی وام و طلب را در موجودی و تعدیلات ماهانه ثبت کنید.
      </p>
      <div className="tabs" aria-label="نوع تعهد">
        <button
          className={section === "debt" ? "active" : ""}
          onClick={() => setSection("debt")}
        >
          بدهی‌های من
        </button>
        <button
          className={section === "receivable" ? "active" : ""}
          onClick={() => setSection("receivable")}
        >
          طلب‌های من
        </button>
      </div>
      <Panel title={section === "debt" ? "بدهی‌های من" : "طلب‌های من"}>
        {!s.debts.some((d) => d.type === section) ? (
          <Empty title="هیچ بدهی یا طلبی ثبت نشده" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>عنوان</th>
                  <th>نوع</th>
                  <th>مبلغ اولیه</th>
                  <th>باقی‌مانده</th>
                  <th>سررسید</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {s.debts
                  .filter((d) => d.type === section)
                  .map((d) => (
                    <tr key={d.id}>
                      <td>
                        <strong>{d.title}</strong>
                        <small>
                          {d.remaining === 0
                            ? "تسویه‌شده"
                            : d.includedInAssets
                              ? "در ارزش حساب‌ها لحاظ شده"
                              : "باز"}
                        </small>
                      </td>
                      <td>
                        <span className="badge">
                          {d.type === "debt" ? "بدهی" : "طلب"}
                        </span>
                      </td>
                      <td>{money(d.initial)}</td>
                      <td>{money(d.remaining)}</td>
                      <td dir="ltr">{d.due || "—"}</td>
                      <td>
                        <div className="row-actions">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={d.remaining === 0}
                            onClick={() => setPay(d)}
                          >
                            <HandCoins size={15} />
                            تسویه
                          </Button>
                          <Button
                            aria-label={`ویرایش ${d.title}`}
                            variant="ghost"
                            size="icon"
                            onClick={() => setEdit(d)}
                          >
                            <Pencil size={15} />
                          </Button>
                          <Button
                            aria-label="تاریخچه پرداخت"
                            variant="ghost"
                            size="icon"
                            onClick={() => setHistory(d)}
                          >
                            <History size={15} />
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
          title={edit ? "ویرایش تعهد" : "بدهی یا طلب جدید"}
          onClose={() => setEdit(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                await commit((s) => {
                  const initial = amount(f.get("initial"));
                  const paid = s.payments
                    .filter((p) => p.debtId === edit?.id)
                    .reduce((n, p) => n + p.amount, 0);
                  if (initial < paid)
                    throw new Error(
                      "مبلغ اولیه نمی‌تواند از مجموع تسویه‌ها کمتر باشد.",
                    );
                  const d: Debt = {
                    id: edit?.id ?? newId(),
                    title: String(f.get("title")),
                    type: f.get("type") as Debt["type"],
                    initial,
                    remaining: initial - paid,
                    date: digits(String(f.get("date"))),
                    due: digits(String(f.get("due"))),
                    notes: String(f.get("notes")),
                    includedInAssets: f.has("included"),
                  };
                  const i = s.debts.findIndex((x) => x.id === d.id);
                  if (i < 0) s.debts.push(d);
                  else s.debts[i] = d;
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
              <Field label="نوع">
                <select name="type" defaultValue={edit?.type ?? "debt"}>
                  <option value="debt">بدهی</option>
                  <option value="receivable">طلب</option>
                </select>
              </Field>
              <Field label={"مبلغ اولیه (" + unit + ")"}>
                <MoneyInput name="initial" value={edit?.initial} />
              </Field>
              <Field label="تاریخ ثبت (شمسی)">
                <JalaliDateInput
                  name="date"
                  value={edit?.date ?? today()}
                  required
                />
              </Field>
              <Field label="سررسید (اختیاری، ۱۴۰۵/۱۰/۰۱)">
                <JalaliDateInput name="due" value={edit?.due} />
              </Field>
            </div>
            <Field label="توضیحات">
              <textarea name="notes" defaultValue={edit?.notes} />
            </Field>
            <Check
              name="included"
              label="این طلب به‌عنوان دارایی، یا این بدهی با کسر از ارزش حساب، قبلاً در حساب‌ها منظور شده است (در خالص دارایی دوباره شمرده نشود)"
              checked={edit?.includedInAssets}
            />
            <p className="form-note">
              واریز مبلغ وام به حساب، به‌تنهایی دلیل انتخاب این گزینه نیست؛ بدهی
              آن همچنان باید از خالص دارایی کسر شود.
            </p>
            <Button disabled={busy}>ذخیره</Button>
          </form>
        </Modal>
      )}
      {pay && (
        <Modal
          title={`تسویه ${pay.title}`}
          description={`مانده فعلی: ${money(pay.remaining)}`}
          onClose={() => setPay(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                await commit((s) => {
                  const d = s.debts.find((x) => x.id === pay.id)!;
                  const n = amount(f.get("amount"));
                  if (n <= 0 || n > d.remaining)
                    throw new Error(
                      "مبلغ تسویه باید مثبت و حداکثر برابر مانده باشد.",
                    );
                  s.payments.push({
                    id: newId(),
                    debtId: d.id,
                    amount: n,
                    date: digits(String(f.get("date"))),
                  });
                  d.remaining -= n;
                })
              )
                setPay(undefined);
            }}
          >
            <Field label={"مبلغ تسویه (" + unit + ")"}>
              <MoneyInput name="amount" value={pay.remaining} />
            </Field>
            <Field label="تاریخ تسویه (شمسی)">
              <JalaliDateInput name="date" value={today()} required />
            </Field>
            <Button disabled={busy}>ثبت تسویه</Button>
          </form>
        </Modal>
      )}
      {history && (
        <Modal
          title={`تاریخچه ${history.title}`}
          onClose={() => setHistory(undefined)}
        >
          {s.payments.some((p) => p.debtId === history.id) ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>تاریخ</th>
                    <th>مبلغ تسویه</th>
                  </tr>
                </thead>
                <tbody>
                  {s.payments
                    .filter((p) => p.debtId === history.id)
                    .map((p) => (
                      <tr key={p.id}>
                        <td>{p.date}</td>
                        <td>{money(p.amount)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty description="هنوز تسویه‌ای ثبت نشده است." />
          )}
        </Modal>
      )}
    </>
  );
}
