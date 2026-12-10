import { useState, type ReactNode } from "react";
import {
  Plus,
  Landmark,
  Wallet,
  Gem,
  Pencil,
  History,
  ArrowLeftRight,
} from "lucide-react";
import { useData } from "../data/context";
import { accountTypes, newId, now, type Account } from "../domain/model";
import { dateLabel, monthLabel, number } from "../lib/format";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import {
  Check,
  Empty,
  Field,
  MoneyInput,
  PageHeading,
} from "../components/common";
export function AccountIcon({ account }: { account: Account }) {
  const Icon =
    account.icon === "gem" ? Gem : account.icon === "bank" ? Landmark : Wallet;
  return (
    <span
      className="account-icon"
      style={{ color: account.color, background: account.color + "16" }}
    >
      <Icon size={23} />
    </span>
  );
}
export function Accounts({
  shortcut,
  embedded = false,
}: {
  shortcut?: ReactNode;
  embedded?: boolean;
}) {
  const { s, commit, busy, amount, money, unit } = useData();
  const [edit, setEdit] = useState<Account | null | undefined>();
  const [history, setHistory] = useState<Account>();
  const [quick, setQuick] = useState<Account>();
  const total = s.accounts.reduce((n, a) => n + a.balance, 0);
  return (
    <>
      <PageHeading
        title={embedded ? "حساب‌ها" : "حساب‌های من"}
        action={
          <>
            <Button onClick={() => setEdit(null)}>
              <Plus size={18} />
              افزودن حساب
            </Button>
            {shortcut}
          </>
        }
      />
      <div className="summary-strip">
        <span>مجموع ارزش حساب‌ها</span>
        <strong>{money(total)}</strong>
        <span>
          {number(s.accounts.filter((a) => a.active).length)} حساب فعال
        </span>
      </div>
      {!s.accounts.length ? (
        <Empty
          title="اولین حساب خود را اضافه کنید"
          action={
            <Button onClick={() => setEdit(null)}>
              <Plus size={17} />
              ساخت حساب
            </Button>
          }
        />
      ) : (
        <div className="account-grid">
          {s.accounts.map((a) => (
            <section
              className={`panel account-card ${a.active ? "" : "inactive"}`}
              key={a.id}
            >
              <div className="account-top">
                <AccountIcon account={a} />
                <div>
                  <h3>{a.name}</h3>
                  <p>
                    {accountTypes[a.type]} · {a.active ? "فعال" : "غیرفعال"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`ویرایش ${a.name}`}
                  onClick={() => setEdit(a)}
                >
                  <Pencil size={16} />
                </Button>
              </div>
              <strong className="account-balance">{money(a.balance)}</strong>
              <div className="progress">
                <i
                  style={{
                    width: `${total ? (a.balance / total) * 100 : 0}%`,
                    background: a.color,
                  }}
                />
              </div>
              <div className="account-meta">
                <span>
                  {total ? number((a.balance / total) * 100) : "۰"}٪ از دارایی
                </span>
                <span>
                  {a.spendable && a.liquid
                    ? "قابل استفاده برای خرید"
                    : "خارج از بودجه خرید"}
                </span>
              </div>
              <p className="muted">{a.notes}</p>
              <div className="account-actions">
                <Button variant="outline" size="sm" onClick={() => setQuick(a)}>
                  <ArrowLeftRight size={14} />
                  موجودی جدید
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setHistory(a)}>
                  <History size={15} />
                  تاریخچه
                </Button>
              </div>
              <small className="muted">
                به‌روزرسانی: {dateLabel(a.updatedAt)}
              </small>
            </section>
          ))}
        </div>
      )}
      {edit !== undefined && (
        <Modal
          title={edit ? "ویرایش حساب" : "حساب جدید"}
          onClose={() => setEdit(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              (await commit((d) => {
                const a: Account = {
                  id: edit?.id ?? newId(),
                  name: String(f.get("name")),
                  type: f.get("type") as Account["type"],
                  balance: amount(f.get("balance")),
                  color: String(f.get("color")),
                  icon: f.get("icon") as Account["icon"],
                  notes: String(f.get("notes")),
                  liquid: f.has("liquid"),
                  spendable: f.has("spendable"),
                  active: f.has("active"),
                  updatedAt: now(),
                };
                const i = d.accounts.findIndex((x) => x.id === a.id);
                if (i < 0) d.accounts.push(a);
                else d.accounts[i] = a;
              })) && setEdit(undefined);
            }}
          >
            <div className="form-grid">
              <Field label="نام حساب">
                <input
                  name="name"
                  defaultValue={edit?.name}
                  required
                  maxLength={120}
                  autoFocus
                />
              </Field>
              <Field label="نوع حساب">
                <select name="type" defaultValue={edit?.type ?? "bank"}>
                  {Object.entries(accountTypes).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={"موجودی / ارزش فعلی (" + unit + ")"}>
                <MoneyInput name="balance" value={edit?.balance} />
              </Field>
              <Field label="رنگ حساب">
                <input
                  type="color"
                  name="color"
                  defaultValue={edit?.color ?? "#717176"}
                />
              </Field>
              <Field label="آیکون">
                <select name="icon" defaultValue={edit?.icon ?? "bank"}>
                  <option value="bank">بانک</option>
                  <option value="wallet">کیف پول</option>
                  <option value="gem">دارایی</option>
                </select>
              </Field>
            </div>
            <Field label="توضیحات">
              <textarea name="notes" defaultValue={edit?.notes} />
            </Field>
            <div className="check-list">
              <Check
                name="active"
                label="حساب فعال است"
                checked={edit?.active ?? true}
              />
              <Check
                name="liquid"
                label="این دارایی نقدشونده است"
                checked={edit?.liquid ?? false}
              />
              <Check
                name="spendable"
                label="برای بودجه خرید استفاده شود"
                checked={edit?.spendable ?? false}
              />
            </div>
            <p className="form-note">
              طلا و سرمایه‌گذاری فقط با انتخاب خودتان در بودجه خرید لحاظ
              می‌شوند. حساب غیرفعال همچنان ارزش و تاریخچه خود را حفظ می‌کند.
            </p>
            <Button disabled={busy} type="submit">
              ذخیره حساب
            </Button>
          </form>
        </Modal>
      )}
      {quick && (
        <Modal
          title={`به‌روزرسانی ${quick.name}`}
          description="این تغییر، موجودی پایان ماه‌های قبلی را تغییر نمی‌دهد."
          onClose={() => setQuick(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                await commit((d) => {
                  const a = d.accounts.find((a) => a.id === quick.id)!;
                  a.balance = amount(f.get("balance"));
                  a.updatedAt = now();
                })
              )
                setQuick(undefined);
            }}
          >
            <Field label={"موجودی فعلی (" + unit + ")"}>
              <MoneyInput name="balance" value={quick.balance} />
            </Field>
            <Button disabled={busy}>ذخیره موجودی</Button>
          </form>
        </Modal>
      )}
      {history && (
        <Modal
          title={`تاریخچه ${history.name}`}
          onClose={() => setHistory(undefined)}
        >
          <p className="form-note">
            موجودی فعلی: {money(history.balance)} —{" "}
            {dateLabel(history.updatedAt)}
          </p>
          {s.snapshots.filter((x) => x.accountId === history.id).length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ماه</th>
                    <th>وضعیت</th>
                    <th>موجودی پایان ماه</th>
                  </tr>
                </thead>
                <tbody>
                  {s.snapshots
                    .filter((x) => x.accountId === history.id)
                    .map((x) => ({
                      x,
                      m: s.months.find((m) => m.id === x.monthId)!,
                    }))
                    .sort((a, b) => b.m.month.localeCompare(a.m.month))
                    .map(({ x, m }) => (
                      <tr key={x.id}>
                        <td>{monthLabel(m.month)}</td>
                        <td>{m.status === "final" ? "نهایی" : "پیش‌نویس"}</td>
                        <td>{money(x.balance)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty description="برای این حساب هنوز ثبت ماهانه‌ای انجام نشده است." />
          )}
        </Modal>
      )}
    </>
  );
}
