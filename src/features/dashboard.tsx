import { useState } from "react";
import {
  ArrowUpLeft,
  Plus,
  ShieldCheck,
  ArrowLeftRight,
  Wallet,
  CheckCircle2,
  CalendarDays,
  ArrowDownLeft,
} from "lucide-react";
import { useData } from "../data/context";
import {
  monthlyMetrics,
  netWorth,
  purchasingPower,
  receivedIncome,
} from "../domain/finance";
import {
  currentMonth,
  dateLabel,
  monthLabel,
  number,
  today,
} from "../lib/format";
import { Button } from "../components/ui/button";
import {
  Empty,
  PageHeading,
  Panel,
  Stat,
  TextLink,
} from "../components/common";
import { Distribution, FinancialChart } from "../components/charts";
import { AccountIcon } from "./accounts";
export function Dashboard({ navigate }: { navigate: (page: string) => void }) {
  const { s, money, moneyNumber, unit } = useData();
  const [range, setRange] = useState("6");
  const month = currentMonth(),
    metrics = monthlyMetrics(s, month),
    budget = purchasingPower(s);
  const last = s.months
    .slice()
    .sort((a, b) => b.month.localeCompare(a.month))[0];
  const updated = s.accounts
    .map((a) => a.updatedAt)
    .sort()
    .at(-1);
  const expected =
    s.incomes
      .filter(
        (i) =>
          i.type === "salary" && i.month === month && i.status === "expected",
      )
      .reduce((n, i) => n + i.amount, 0) || s.settings.expectedSalary;
  const salary = receivedIncome(
    s.incomes.filter((i) => i.type === "salary" && i.month === month),
  );
  const available = s.wishes
    .filter((w) => !w.purchased && w.price <= budget.available)
    .slice(0, 3);
  return (
    <>
      <PageHeading
        title="یک نگاه به دارایی شما"
        description="دارایی؛ دید روشن به زندگی مالی."
        action={
          <>
            <span className="date-chip">
              <CalendarDays size={15} />
              {today()}
            </span>
            <Button onClick={() => navigate("monthly")}>
              <Plus size={18} />
              ثبت ماه جدید
            </Button>
          </>
        }
      />
      <div className="hero-grid">
        <section className="wealth-hero">
          <div className="hero-eyebrow">
            <span>
              <span className="status-dot" />
              نمای کلی دارایی
            </span>
            <Wallet size={22} strokeWidth={1.5} />
          </div>
          <p>مجموع موجودی حساب‌ها</p>
          <div className="hero-value">
            {moneyNumber(budget.total)}
            <span>{unit}</span>
          </div>
          <div className="hero-divider" />
          <div className="hero-bottom">
            <div>
              <small>
                خالص دارایی{" "}
                <span title="ارزش حساب‌ها + طلب‌ها − بدهی‌ها">ⓘ</span>
              </small>
              <strong>{money(netWorth(s))}</strong>
            </div>
            <Button variant="ghost" onClick={() => navigate("accounts")}>
              مشاهده حساب‌ها
              <ArrowUpLeft size={17} />
            </Button>
          </div>
        </section>
        <section className="budget-hero">
          <div className="hero-eyebrow">
            <span>با خیال آسوده تصمیم بگیرید</span>
            <ShieldCheck size={23} strokeWidth={1.5} />
          </div>
          <p>بودجه آزاد برای خرید</p>
          <div className="budget-value">
            {moneyNumber(budget.available)} <small>{unit}</small>
          </div>
          <p className="muted">پس از کنار گذاشتن ذخیره و تعهدات ضروری</p>
          {budget.shortfall > 0 && (
            <p className="danger">کسری: {money(budget.shortfall)}</p>
          )}
          <Button variant="outline" onClick={() => navigate("wishlist")}>
            بررسی قدرت خرید
            <ArrowUpLeft size={16} />
          </Button>
        </section>
      </div>
      <div className="stats-grid">
        <Stat
          label="درآمد این ماه"
          value={metrics.hasIncomeData ? metrics.income : null}
          hint={monthLabel(month)}
        />
        <Stat
          label="حقوق دریافتی"
          value={metrics.hasIncomeData ? metrics.salary : null}
          hint="فقط دریافتی‌های ثبت‌شده"
        />
        <Stat
          label="مخارج برآوردی"
          value={metrics.expenses}
          hint="نیازمند موجودی دو ماه متوالی"
        />
        <Stat
          label="پس‌انداز برآوردی"
          value={metrics.savings}
          hint="درآمد منهای مخارج برآوردی"
        />
      </div>
      {metrics.expenses !== null && metrics.expenses < 0 && (
        <p className="warning">
          مخارج برآوردی منفی است؛ درآمدها و تعدیلات این ماه را بررسی کنید.
        </p>
      )}
      <div className="section-toolbar">
        <div>
          <h2>مسیر مالی شما</h2>
          <p className="muted">هر ماه، یک قدم به شناخت بهتر</p>
        </div>
        <select
          aria-label="بازه زمانی نمودار"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="3">سه ماه اخیر</option>
          <option value="6">شش ماه اخیر</option>
          <option value="12">یک سال اخیر</option>
          <option value="all">همه زمان‌ها</option>
        </select>
      </div>
      <div className="chart-grid">
        <Panel
          title="روند موجودی"
          subtitle="مجموع موجودی در پایان ماه‌های ثبت‌شده"
          action={<span className="legend-dot">{unit}</span>}
        >
          <FinancialChart s={s} range={range} />
        </Panel>
        <Panel title="درآمد و مخارج" subtitle="مقایسه ماهانه · مقادیر برآوردی">
          <FinancialChart s={s} range={range} kind="cashflow" />
        </Panel>
      </div>
      <div className="dashboard-lower">
        <Panel
          title="حساب‌های شما"
          subtitle={`${number(s.accounts.length)} حساب در یک نگاه`}
          action={
            <TextLink onClick={() => navigate("accounts")}>
              همه حساب‌ها
            </TextLink>
          }
        >
          {!s.accounts.length ? (
            <Empty
              title="از اولین حساب شروع کنید"
              description="موجودی فعلی را وارد کنید؛ بقیه مسیر ساده است."
              action={
                <Button variant="outline" onClick={() => navigate("accounts")}>
                  <Plus size={16} />
                  افزودن حساب
                </Button>
              }
            />
          ) : (
            <div className="account-rows">
              {s.accounts.slice(0, 4).map((a) => (
                <button key={a.id} onClick={() => navigate("accounts")}>
                  <AccountIcon account={a} />
                  <div className="grow">
                    <strong>{a.name}</strong>
                    <small>{a.active ? "حساب فعال" : "غیرفعال"}</small>
                  </div>
                  <strong>{money(a.balance)}</strong>
                  <ArrowUpLeft size={16} />
                </button>
              ))}
              <Button
                className="full"
                variant="outline"
                onClick={() => navigate("accounts")}
              >
                <ArrowLeftRight size={16} />
                به‌روزرسانی موجودی
              </Button>
            </div>
          )}
        </Panel>
        <Panel title="ترکیب دارایی" subtitle="سهم هر حساب از مجموع موجودی">
          <Distribution s={s} />
        </Panel>
      </div>
      <div className="dashboard-lower">
        <Panel
          title="یک قدم تا خرید بعدی"
          subtitle="این خریدها با بودجه فعلی قابل انجام‌اند."
          action={
            <TextLink onClick={() => navigate("wishlist")}>لیست خرید</TextLink>
          }
        >
          {!available.length ? (
            <Empty
              title="خرید قابل انجامی ثبت نشده"
              description="خواسته‌هایتان را به لیست خرید اضافه کنید."
            />
          ) : (
            <div className="simple-list">
              {available.map((w) => (
                <div key={w.id}>
                  <span className="mini-icon">
                    <ArrowDownLeft size={18} />
                  </span>
                  <strong className="grow">{w.name}</strong>
                  <span>{money(w.price)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="وضعیت این ماه" subtitle={monthLabel(month)}>
          <div className="status-list">
            <div>
              <CheckCircle2 className="teal" size={19} />
              <span className="grow">وضعیت حقوق</span>
              <strong>
                {salary > 0
                  ? "دریافت ثبت شده"
                  : expected > 0
                    ? "در انتظار دریافت"
                    : "هنوز ثبت نشده"}
              </strong>
            </div>
            <div>
              <CalendarDays size={19} />
              <span className="grow">آخرین ثبت ماهانه</span>
              <strong>
                {last
                  ? `${monthLabel(last.month)} · ${last.status === "final" ? "نهایی" : "پیش‌نویس"}`
                  : "هنوز ثبت نشده"}
              </strong>
            </div>
            <div>
              <ArrowLeftRight size={19} />
              <span className="grow">آخرین به‌روزرسانی</span>
              <strong>{updated ? dateLabel(updated) : "هنوز ثبت نشده"}</strong>
            </div>
          </div>
          <div className="privacy-note">
            <ShieldCheck size={16} />
            <span>اطلاعات شما فقط روی همین دستگاه ذخیره می‌شود.</span>
          </div>
        </Panel>
      </div>
    </>
  );
}
