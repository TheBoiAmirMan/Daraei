import { FinancialYear } from "../components/financial-year";
import { HistoryRecords, HistoricalTrend } from "./history";
import { useState } from "react";
import { useData } from "../data/context";
import { reportRows, receivedIncome } from "../domain/finance";
import { currentMonth, monthLabel, number } from "../lib/format";
import { Distribution, FinancialChart } from "../components/charts";
import {
  Empty,
  Field,
  financialTone,
  PageHeading,
  Panel,
  Stat,
} from "../components/common";
export function Reports({
  year: financialYear,
  setYear,
}: {
  year: string;
  setYear: (year: string) => void;
}) {
  const { s, money, moneyNumber, unit } = useData();
  const [range, setRange] = useState(financialYear === "all" ? "all" : "year");
  const current =
    financialYear === "all" || financialYear === currentMonth().slice(0, 4)
      ? currentMonth()
      : financialYear + "-12";
  const [year, month] = current.split("-").map(Number);
  const offset = range === "3" ? 2 : 5;
  const monthIndex = year * 12 + month - 1 - offset;
  const from =
    range === "all"
      ? financialYear === "all"
        ? ""
        : financialYear + "-01"
      : range === "year"
        ? year + "-01"
        : Math.floor(monthIndex / 12) +
          "-" +
          String((monthIndex % 12) + 1).padStart(2, "0");
  const inRange = (key: string) =>
    (financialYear === "all" || key.startsWith(financialYear)) &&
    (!from || key >= from) &&
    key <= current;
  const all = reportRows(s);
  const rows = all.filter((r) => inRange(r.month));
  const incomeRows = s.incomes.filter((i) => inRange(i.month));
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
      <PageHeading title="گزارش‌ها" />
      <div className="filter-row">
        <FinancialYear
          s={s}
          value={financialYear}
          onChange={(value) => {
            setYear(value);
            setRange("all");
          }}
          all
        />
        <Field label="بازه زمانی">
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="all">همه زمان‌ها</option>
            <option value="3">سه ماه اخیر</option>
            <option value="6">شش ماه اخیر</option>
            <option value="year">
              {financialYear === "all" ||
              financialYear === currentMonth().slice(0, 4)
                ? "امسال"
                : "سال انتخاب‌شده"}
            </option>
          </select>
        </Field>
      </div>
      <Panel title="روند تاریخی دارایی (تومان)">
        <HistoricalTrend year={financialYear} />
      </Panel>
      <HistoryRecords year={financialYear} />
      <h2 className="section-title">گزارش ثبت‌های تفصیلی · {unit}</h2>
      <div className="stats-grid">
        <Stat
          label="درآمد کل"
          value={
            rows.length || incomeRows.some((i) => i.status === "received")
              ? inc
              : null
          }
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
          signed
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
          <FinancialChart s={s} range="all" from={from} to={current} />
        </Panel>
        <Panel title="درآمد و مخارج برآوردی">
          <FinancialChart
            s={s}
            range="all"
            from={from}
            to={current}
            kind="cashflow"
          />
        </Panel>
      </div>
      <details className="disclosure">
        <summary>تحلیل پس‌انداز و خالص دارایی</summary>
        <div className="chart-grid">
          <Panel title="روند پس‌انداز برآوردی">
            <FinancialChart
              s={s}
              range="all"
              from={from}
              to={current}
              kind="savings"
            />
          </Panel>
          <Panel
            title="روند خالص دارایی"
            subtitle="بر مبنای تاریخ ثبت تعهدها و تسویه‌ها"
          >
            <FinancialChart
              s={s}
              range="all"
              from={from}
              to={current}
              kind="worth"
            />
          </Panel>
        </div>
      </details>
      <details className="disclosure">
        <summary>تاریخچه مالی و مقایسه سال‌ها</summary>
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
                      <td className={financialTone(r.savings)}>
                        {moneyNumber(r.savings)}
                      </td>
                      <td className={financialTone(r.change)}>
                        {moneyNumber(r.change)}
                      </td>
                      <td>{moneyNumber(r.adjustments)}</td>
                      <td>
                        {r.rate === null ? "نامشخص" : number(r.rate) + "٪"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        {years.length > 1 && (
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
                            receivedIncome(
                              i.filter((i) => i.type === "salary"),
                            ),
                          )}
                        </td>
                        <td>
                          {money(
                            receivedIncome(
                              i.filter((i) => i.type !== "salary"),
                            ),
                          )}
                        </td>
                        <td>{money(receivedIncome(i))}</td>
                        <td>
                          {number(
                            all.filter((r) => r.month.startsWith(y)).length,
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        )}
      </details>
      <details className="disclosure">
        <summary>ترکیب دارایی</summary>
        <Panel title="توزیع فعلی دارایی">
          <Distribution s={s} />
        </Panel>
      </details>
    </>
  );
}
