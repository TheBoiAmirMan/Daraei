import { useState } from "react";
import { useData } from "../data/context";
import { reportRows, receivedIncome } from "../domain/finance";
import { currentMonth, monthLabel, number } from "../lib/format";
import { Distribution, FinancialChart } from "../components/charts";
import { Empty, Field, PageHeading, Panel, Stat } from "../components/common";
export function Reports() {
  const { s, money, moneyNumber, unit } = useData();
  const [year, setYear] = useState(currentMonth().slice(0, 4));
  const [range, setRange] = useState("all");
  const all = reportRows(s);
  const scoped = {
    ...s,
    months: s.months.filter((m) => year === "all" || m.month.startsWith(year)),
  };
  let rows = reportRows(scoped);
  if (range !== "all" && rows.length) {
    const [y, m] = rows.at(-1)!.month.split("-").map(Number);
    rows = rows.filter((r) => {
      const [a, b] = r.month.split("-").map(Number);
      return y * 12 + m - a * 12 - b < Number(range);
    });
  }
  const incomeRows = s.incomes.filter(
    (i) =>
      (year === "all" || i.month.startsWith(year)) &&
      (range === "all" || rows.some((r) => r.month === i.month)),
  );
  const inc = receivedIncome(incomeRows),
    salary = receivedIncome(incomeRows.filter((i) => i.type === "salary"));
  const known = rows.filter((r) => r.expenses !== null);
  const expenses = known.reduce((n, r) => n + r.expenses!, 0),
    savings = known.reduce((n, r) => n + r.savings!, 0),
    knownIncome = known.reduce((n, r) => n + r.income, 0);
  const years = [
    ...new Set([
      currentMonth().slice(0, 4),
      ...all.map((r) => r.month.slice(0, 4)),
      ...s.incomes.map((i) => i.month.slice(0, 4)),
    ]),
  ]
    .sort()
    .reverse();
  return (
    <>
      <PageHeading
        title="گزارش‌ها"
        description="پشت هر عدد، بخشی از مسیر مالی شماست."
      />
      <div className="filter-row">
        <Field label="سال">
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="all">همه سال‌ها</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {number(Number(y)).replace(/٬/g, "")}
              </option>
            ))}
          </select>
        </Field>
        <Field label="بازه زمانی">
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="all">همه ماه‌های ثبت‌شده</option>
            <option value="3">سه ماه اخیر</option>
            <option value="6">شش ماه اخیر</option>
            <option value="12">یک سال اخیر</option>
          </select>
        </Field>
      </div>
      <div className="stats-grid">
        <Stat
          label="درآمد کل"
          value={inc}
          hint={`حقوق ${money(salary)} · سایر ${money(inc - salary)}`}
          accent
        />
        <Stat
          label="مخارج برآوردی"
          value={known.length ? expenses : null}
          hint={`فقط ${number(known.length)} ماه با مبنای مقایسه`}
        />
        <Stat
          label="پس‌انداز برآوردی"
          value={known.length ? savings : null}
          hint={`نرخ پس‌انداز: ${knownIncome > 0 ? number((savings / knownIncome) * 100) + "٪" : "نامشخص"}`}
        />
        <Stat
          label="میانگین مخارج"
          value={known.length ? expenses / known.length : null}
          hint="ماه‌های نامشخص از میانگین حذف شده‌اند"
        />
      </div>
      <p className="form-note">
        میانگین درآمد ماهانه:{" "}
        {money(
          new Set([
            ...rows.map((r) => r.month),
            ...incomeRows
              .filter((i) => i.status === "received")
              .map((i) => i.month),
          ]).size
            ? inc /
                new Set([
                  ...rows.map((r) => r.month),
                  ...incomeRows
                    .filter((i) => i.status === "received")
                    .map((i) => i.month),
                ]).size
            : null,
        )}
        ؛ فقط ماه‌های دارای اطلاعات محاسبه می‌شوند.
      </p>
      <div className="chart-grid">
        <Panel title="روند موجودی">
          <FinancialChart s={scoped} range={range} />
        </Panel>
        <Panel title="درآمد و مخارج برآوردی">
          <FinancialChart s={scoped} range={range} kind="cashflow" />
        </Panel>
        <Panel title="روند پس‌انداز برآوردی">
          <FinancialChart s={scoped} range={range} kind="savings" />
        </Panel>
        <Panel
          title="روند خالص دارایی"
          subtitle="بر مبنای تاریخ ثبت تعهدها و تسویه‌ها"
        >
          <FinancialChart s={scoped} range={range} kind="worth" />
        </Panel>
      </div>
      <Panel
        title="عملکرد ماهانه"
        subtitle={
          "ماه‌های ثبت‌نشده صفر در نظر گرفته نمی‌شوند. واحد مبالغ: " + unit
        }
      >
        {!rows.length ? (
          <Empty />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ماه</th>
                  <th>حقوق</th>
                  <th>سایر درآمد</th>
                  <th>درآمد کل</th>
                  <th>مخارج برآوردی</th>
                  <th>پس‌انداز برآوردی</th>
                  <th>تغییر موجودی</th>
                  <th>تعدیل ارزش / جریان</th>
                  <th>نرخ پس‌انداز</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.month}>
                    <td>{monthLabel(r.month)}</td>
                    <td>{moneyNumber(r.salary)}</td>
                    <td>{moneyNumber(r.other)}</td>
                    <td>{moneyNumber(r.income)}</td>
                    <td
                      className={
                        r.expenses !== null && r.expenses < 0 ? "danger" : ""
                      }
                    >
                      {moneyNumber(r.expenses)}
                    </td>
                    <td>{moneyNumber(r.savings)}</td>
                    <td>{moneyNumber(r.change)}</td>
                    <td>{moneyNumber(r.adjustments)}</td>
                    <td>{r.rate === null ? "نامشخص" : number(r.rate) + "٪"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="مقایسه سال‌ها">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>سال</th>
                <th>حقوق دریافتی</th>
                <th>سایر درآمدها</th>
                <th>کل درآمد</th>
                <th>ماه‌های نهایی</th>
              </tr>
            </thead>
            <tbody>
              {years.map((y) => {
                const i = s.incomes.filter((i) => i.month.startsWith(y));
                return (
                  <tr key={y}>
                    <td>{y}</td>
                    <td>
                      {money(
                        receivedIncome(i.filter((i) => i.type === "salary")),
                      )}
                    </td>
                    <td>
                      {money(
                        receivedIncome(i.filter((i) => i.type !== "salary")),
                      )}
                    </td>
                    <td>{money(receivedIncome(i))}</td>
                    <td>
                      {number(all.filter((r) => r.month.startsWith(y)).length)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="توزیع فعلی دارایی">
        <Distribution s={s} />
      </Panel>
    </>
  );
}
