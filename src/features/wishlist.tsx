import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  ShoppingBag,
  Check,
  RotateCcw,
  Calculator,
} from "lucide-react";
import { useData } from "../data/context";
import { newId, now, type Wish } from "../domain/model";
import { purchasingPower, simulate } from "../domain/finance";
import { dateLabel, number } from "../lib/format";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import {
  Empty,
  Field,
  MoneyInput,
  PageHeading,
  Panel,
  Stat,
} from "../components/common";
const priorities = { high: "زیاد", medium: "متوسط", low: "کم" };
export function Wishlist() {
  const { s, commit, busy, amount, money, unit } = useData();
  const [edit, setEdit] = useState<Wish | null | undefined>();
  const [remove, setRemove] = useState<Wish>();
  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState("all");
  const budget = purchasingPower(s),
    sim = simulate(s, selected);
  const rows = [...s.wishes]
    .filter(
      (w) =>
        filter === "all" ||
        (filter === "purchased"
          ? w.purchased
          : !w.purchased &&
            (filter === "available"
              ? w.price <= budget.available
              : w.price > budget.available)),
    )
    .sort(
      (a, b) =>
        ["high", "medium", "low"].indexOf(a.priority) -
        ["high", "medium", "low"].indexOf(b.priority),
    );
  const updated = s.accounts
    .map((a) => a.updatedAt)
    .sort()
    .at(-1);
  return (
    <>
      <PageHeading
        title="خریدهای من"
        description="برای چیزهایی که دوست دارید، آگاهانه تصمیم بگیرید."
        action={
          <Button onClick={() => setEdit(null)}>
            <Plus size={18} />
            افزودن به لیست خرید
          </Button>
        }
      />
      <div className="stats-grid three">
        <Stat
          label="بودجه آزاد برای خرید"
          value={budget.available}
          hint="نقدشونده قابل خرج − ذخیره − تعهدات"
          accent
        />
        <Stat
          label="ذخیره محافظت‌شده"
          value={s.settings.reserve}
          hint="فقط از حساب‌های قابل خرج کنار گذاشته می‌شود"
        />
        <Stat
          label="تعهدات پیش رو"
          value={s.settings.commitments}
          hint={
            budget.shortfall
              ? `کسری بودجه: ${money(budget.shortfall)}`
              : "با تنظیمات مالی شما محاسبه می‌شود"
          }
        />
      </div>
      <p className="muted">
        اعتبار موجودی: {updated ? dateLabel(updated) : "هنوز موجودی ثبت نشده"}
      </p>
      <div className="wishlist-layout">
        <div>
          <div className="tabs">
            {[
              ["all", "همه خریدها"],
              ["available", "قابل خرید"],
              ["unavailable", "خارج از بودجه"],
              ["purchased", "خریداری‌شده"],
            ].map(([v, l]) => (
              <button
                key={v}
                className={filter === v ? "active" : ""}
                onClick={() => setFilter(v)}
              >
                {l}
              </button>
            ))}
          </div>
          {!rows.length ? (
            <Empty
              title="جای خریدهای آینده‌تان اینجاست"
              description="قیمت‌ها را خودتان وارد کنید و پیش از خرید، نتیجه را ببینید."
              action={
                <Button variant="outline" onClick={() => setEdit(null)}>
                  افزودن خرید
                </Button>
              }
            />
          ) : (
            <div className="wish-list">
              {rows.map((w) => (
                <article
                  key={w.id}
                  className={`wish-card panel ${selected.includes(w.id) && !w.purchased ? "selected" : ""}`}
                >
                  <div className="wish-top">
                    <input
                      aria-label={`انتخاب ${w.name}`}
                      type="checkbox"
                      disabled={w.purchased}
                      checked={selected.includes(w.id) && !w.purchased}
                      onChange={(e) =>
                        setSelected((ids) =>
                          e.target.checked
                            ? [...ids, w.id]
                            : ids.filter((id) => id !== w.id),
                        )
                      }
                    />
                    <span className="wish-icon">
                      <ShoppingBag size={21} />
                    </span>
                    <div className="grow">
                      <h3>{w.name}</h3>
                      <p>
                        {w.category || "خرید شخصی"} · اولویت{" "}
                        {priorities[w.priority]}
                      </p>
                    </div>
                    <strong>{money(w.price)}</strong>
                  </div>
                  <div className="wish-bottom">
                    <span className={`badge ${w.purchased ? "" : "success"}`}>
                      {w.purchased
                        ? "خریداری‌شده"
                        : w.price <= budget.available
                          ? "قابل خرید"
                          : "خارج از بودجه"}
                    </span>
                    <small className="muted">
                      قیمت: {dateLabel(w.updatedAt)}
                    </small>
                    <div className="row-actions">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={
                          w.purchased
                            ? "بازگرداندن به لیست"
                            : "علامت خریداری‌شده"
                        }
                        onClick={() =>
                          commit((d) => {
                            const item = d.wishes.find((x) => x.id === w.id)!;
                            item.purchased = !item.purchased;
                          })
                        }
                      >
                        {w.purchased ? (
                          <RotateCcw size={15} />
                        ) : (
                          <Check size={15} />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`ویرایش ${w.name}`}
                        onClick={() => setEdit(w)}
                      >
                        <Pencil size={15} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`حذف ${w.name}`}
                        onClick={() => setRemove(w)}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </div>
                  {w.notes && <p className="muted">{w.notes}</p>}
                  {w.link && (
                    <p className="muted link-text" dir="ltr">
                      {w.link}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
        <aside>
          <Panel
            title="اگر این‌ها را بخرم…"
            subtitle="خریدها را از لیست انتخاب کنید."
            className="simulator"
          >
            <Calculator size={27} className="teal" />
            <dl>
              <div>
                <dt>جمع خریدهای انتخابی</dt>
                <dd>{money(sim.cost)}</dd>
              </div>
              <div>
                <dt>موجودی کل پس از خرید</dt>
                <dd>{money(sim.remaining)}</dd>
              </div>
              <div>
                <dt>بودجه آزاد باقی‌مانده</dt>
                <dd className="teal">{money(sim.available)}</dd>
              </div>
              <div>
                <dt>کسری احتمالی</dt>
                <dd className={sim.shortfall ? "danger" : ""}>
                  {money(sim.shortfall)}
                </dd>
              </div>
              <div>
                <dt>مصرف از ذخیره محافظت‌شده</dt>
                <dd>{money(sim.reserveUsed)}</dd>
              </div>
            </dl>
            <div className="progress">
              <i style={{ width: `${Math.min(100, sim.percent ?? 0)}%` }} />
            </div>
            <p className="muted">
              {sim.percent === null
                ? "بودجه خریدی در دسترس نیست"
                : `${number(sim.percent)}٪ از بودجه خرید`}
            </p>
            <Button
              variant="outline"
              onClick={() => setSelected([])}
              disabled={!selected.length}
            >
              پاک کردن انتخاب‌ها
            </Button>
            <p className="form-note">
              شبیه‌سازی و علامت «خریداری‌شده» موجودی حساب‌ها را تغییر نمی‌دهند.
              پس از خرید واقعی، موجودی حساب را به‌روز کنید.
            </p>
          </Panel>
        </aside>
      </div>
      {edit !== undefined && (
        <Modal
          title={edit ? "ویرایش خرید" : "یک خواسته جدید"}
          onClose={() => setEdit(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                await commit((d) => {
                  const w: Wish = {
                    id: edit?.id ?? newId(),
                    name: String(f.get("name")),
                    price: amount(f.get("price")),
                    category: String(f.get("category")),
                    priority: f.get("priority") as Wish["priority"],
                    link: String(f.get("link")),
                    notes: String(f.get("notes")),
                    purchased: edit?.purchased ?? false,
                    updatedAt: now(),
                  };
                  const i = d.wishes.findIndex((x) => x.id === w.id);
                  if (i < 0) d.wishes.push(w);
                  else d.wishes[i] = w;
                })
              )
                setEdit(undefined);
            }}
          >
            <div className="form-grid">
              <Field label="نام محصول">
                <input
                  name="name"
                  defaultValue={edit?.name}
                  required
                  autoFocus
                />
              </Field>
              <Field label={"قیمت تخمینی (" + unit + ")"}>
                <MoneyInput name="price" value={edit?.price} />
              </Field>
              <Field label="دسته‌بندی">
                <input name="category" defaultValue={edit?.category} />
              </Field>
              <Field label="اولویت">
                <select
                  name="priority"
                  defaultValue={edit?.priority ?? "medium"}
                >
                  {Object.entries(priorities).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="لینک محصول (اختیاری)">
              <input name="link" dir="ltr" defaultValue={edit?.link} />
            </Field>
            <Field label="یادداشت">
              <textarea name="notes" defaultValue={edit?.notes} />
            </Field>
            <Button disabled={busy}>ذخیره خرید</Button>
          </form>
        </Modal>
      )}
      {remove && (
        <Modal
          title="حذف از لیست خرید"
          description={`«${remove.name}» حذف شود؟`}
          onClose={() => setRemove(undefined)}
        >
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              if (
                await commit((d) => {
                  d.wishes = d.wishes.filter((w) => w.id !== remove.id);
                })
              )
                setRemove(undefined);
            }}
          >
            تأیید حذف
          </Button>
        </Modal>
      )}
    </>
  );
}
