import { type ReactNode } from "react";
import {
  ChevronLeft,
  Plus,
  ShieldCheck,
  ArrowLeftRight,
  ChartNoAxesCombined,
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
import { currentMonth, dateLabel, monthLabel } from "../lib/format";
import { Button } from "../components/ui/button";
import {
  Empty,
  PageHeading,
  Panel,
  Stat,
  TextLink,
} from "../components/common";

import { Accounts } from "./accounts";
import { FinancialYear } from "../components/financial-year";
import { HistoricalTrend, HistoryActions, HistorySummary } from "./history";
export function Dashboard({
  navigate,
  shortcut,
  year,
  setYear,
}: {
  navigate: (
    page: "home" | "monthly" | "accounts" | "wishlist" | "reports",
  ) => void;
  shortcut?: ReactNode;
  year: string;
  setYear: (year: string) => void;
}) {
  const { s, money, moneyNumber, unit } = useData();

  const month =
      year === "all" || year === currentMonth().slice(0, 4)
        ? currentMonth()
        : (s.months
            .filter((m) => m.month.startsWith(year) && m.status === "final")
            .map((m) => m.month)
            .sort()
            .at(-1) ?? year + "-12"),
    metrics = monthlyMetrics(s, month),
    budget = purchasingPower(s);
  const last = s.months
    .filter((r) => year === "all" || r.month.startsWith(year))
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
      .reduce((n, i) => n + i.amount, 0) ||
    (month === currentMonth() ? s.settings.expectedSalary : 0);
  const salary = receivedIncome(
    s.incomes.filter((i) => i.type === "salary" && i.month === month),
  );
  const available = s.wishes
    .filter((w) => !w.purchased && w.price <= budget.available)
    .slice(0, 3);
  return (
    <>
      <PageHeading
        title="داشبورد"
        action={
          <>
            <FinancialYear s={s} value={year} onChange={setYear} all allowCreate />
            <HistoryActions year={year} compact />
            <Button onClick={() => navigate("monthly")}>
              <Plus size={18} />
              ثبت ماه جدید
            </Button>
            {shortcut}
          </>
        }
      />
      <div className="hero-grid">
        <section className="wealth-hero">
          <div className="hero-eyebrow">
            <Wallet size={22} strokeWidth={1.5} />
          </div>
          <p>موجودی فعلی حساب‌ها · زنده</p>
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
              <ChevronLeft size={17} />
            </Button>
          </div>
        </section>
        <section className="budget-hero">
          <div className="hero-eyebrow">
            <ShieldCheck size={23} strokeWidth={1.5} />
          </div>
          <p>بودجه فعلی برای خرید · زنده</p>
          <div className="budget-value">
            {moneyNumber(budget.available)} <small>{unit}</small>
          </div>
          {budget.shortfall > 0 && (
            <p className="danger">کسری: {money(budget.shortfall)}</p>
          )}
          <Button variant="outline" onClick={() => navigate("wishlist")}>
            بررسی قدرت خرید
            <ChevronLeft size={16} />
          </Button>
        </section>
      </div>
      <HistorySummary year={year} />
      <h2 className="section-title">ثبت تفصیلی · {monthLabel(month)}</h2>
      <div className="stats-grid home-summary">
        <Stat
          label={"درآمد " + monthLabel(month)}
          value={metrics.hasIncomeData ? metrics.income : null}
          hint={monthLabel(month)}
        />
        <Stat
          label="حقوق دریافتی"
          value={metrics.hasIncomeData ? metrics.salary : null}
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
          signed
        />
      </div>
      {metrics.expenses !== null && metrics.expenses < 0 && (
        <p className="warning">
          مخارج برآوردی منفی است؛ درآمدها و تعدیلات این ماه را بررسی کنید.
        </p>
      )}
      <div className="section-toolbar">
        <div>
          <h2>نمودارها</h2>
        </div>
      </div>
      <div className="home-trend">
        <Panel
          title={"روند تاریخی دارایی · " + year + " · تومان"}
          action={<span className="legend-dot">{unit}</span>}
        >
          <HistoricalTrend year={year} />
        </Panel>
      </div>
      <Accounts embedded />
      <button className="reports-entry" onClick={() => navigate("reports")}>
        <ChartNoAxesCombined size={25} />
        <span>
          <strong>گزارش‌های مالی</strong>
          <small>درآمد، پس‌انداز و روند دارایی در گذر زمان</small>
        </span>
        <ChevronLeft size={20} />
      </button>
      <div className="dashboard-lower">
        <Panel
          title="خریدهای در بودجه"
          subtitle="این خریدها با بودجه فعلی قابل انجام‌اند."
          action={
            <TextLink onClick={() => navigate("wishlist")}>لیست خرید</TextLink>
          }
        >
          {!available.length ? (
            <Empty title="خرید قابل انجامی ثبت نشده" />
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
              <CheckCircle2 size={19} />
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
        </Panel>
      </div>
    </>
  );
}
