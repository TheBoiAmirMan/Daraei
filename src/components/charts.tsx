import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { monthLabel, money, majorAmount } from "../lib/format";
import type { State } from "../domain/model";
import { reportRows } from "../domain/finance";
import { Empty } from "./common";
const tooltipStyle = {
  background: "var(--elevated)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--text)",
  fontFamily: "Vazirmatn Variable",
};
export function rangeRows(s: State, range: string) {
  let rows = reportRows(s);
  if (range !== "all" && rows.length) {
    const latest = rows.at(-1)!.month.split("-").map(Number);
    const end = latest[0] * 12 + latest[1];
    rows = rows.filter((r) => {
      const [y, m] = r.month.split("-").map(Number);
      return end - (y * 12 + m) < Number(range);
    });
  }
  if (!rows.length) return [];
  const output: Array<Record<string, string | number | null>> = [];
  let [y, m] = rows[0].month.split("-").map(Number);
  const last = rows.at(-1)!.month;
  while (`${y}-${String(m).padStart(2, "0")}` <= last) {
    const key = `${y}-${String(m).padStart(2, "0")}`,
      row = rows.find((r) => r.month === key);
    output.push({
      month: key,
      label: monthLabel(key),
      balance: row?.closing ?? null,
      income: row?.income ?? null,
      expenses: row?.expenses ?? null,
      savings: row?.savings ?? null,
      worth: row ? historicalWorth(s, key, row.closing ?? 0) : null,
    });
    m++;
    if (m === 13) {
      m = 1;
      y++;
    }
  }
  return output;
}
export function historicalWorth(s: State, key: string, assets: number) {
  let result = assets;
  for (const d of s.debts) {
    if (d.includedInAssets || d.date.slice(0, 7).replace("/", "-") > key)
      continue;
    const paid = s.payments
      .filter(
        (p) => p.debtId === d.id && p.date.slice(0, 7).replace("/", "-") <= key,
      )
      .reduce((n, p) => n + p.amount, 0);
    result += (d.type === "receivable" ? 1 : -1) * (d.initial - paid);
  }
  return result;
}
const axis = {
  tick: { fill: "#94a3b8", fontSize: 11 },
  axisLine: false,
  tickLine: false,
};
export function FinancialChart({
  s,
  range = "6",
  kind = "balance",
}: {
  s: State;
  range?: string;
  kind?: "balance" | "cashflow" | "savings" | "worth";
}) {
  const data = rangeRows(s, range);
  if (!data.length)
    return (
      <Empty
        title="داستان مالی شما از اولین ماه شروع می‌شود"
        description="پس از ثبت نهایی ماه، نمودار واقعی اینجا نمایش داده می‌شود."
      />
    );
  const shared = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="var(--border)"
        strokeDasharray="3 5"
      />
      <XAxis dataKey="label" {...axis} dy={10} minTickGap={30} />
      <YAxis
        {...axis}
        width={66}
        tickFormatter={(v) =>
          new Intl.NumberFormat("fa-IR", {
            notation: "compact",
            maximumFractionDigits: 2,
          }).format(majorAmount(v, s.settings.currency))
        }
      />
      <Tooltip
        contentStyle={tooltipStyle}
        formatter={(v) =>
          money(typeof v === "number" ? v : null, s.settings.currency)
        }
        cursor={{ stroke: "var(--border)", fill: "var(--elevated)" }}
      />
    </>
  );
  return (
    <div className="chart" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        {kind === "cashflow" ? (
          <BarChart
            data={data}
            margin={{ top: 10, right: 10, bottom: 15, left: 0 }}
          >
            {shared}
            <Legend
              iconType="circle"
              wrapperStyle={{ fontSize: 12, paddingTop: 20 }}
            />
            <Bar
              isAnimationActive={false}
              dataKey="income"
              name="درآمد"
              fill="#14b8a6"
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
            />
            <Bar
              isAnimationActive={false}
              dataKey="expenses"
              name="مخارج برآوردی"
              fill="#50637b"
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
            />
          </BarChart>
        ) : kind === "savings" ? (
          <LineChart
            data={data}
            margin={{ top: 10, right: 12, bottom: 15, left: 0 }}
          >
            {shared}
            <Line
              isAnimationActive={false}
              dataKey="savings"
              name="پس‌انداز برآوردی"
              stroke="#10b981"
              strokeWidth={2.5}
              dot={{ r: 4 }}
              connectNulls={false}
            />
          </LineChart>
        ) : (
          <AreaChart
            data={data}
            margin={{ top: 10, right: 12, bottom: 15, left: 0 }}
          >
            <defs>
              <linearGradient
                id={"balance-" + kind}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.24} />
                <stop offset="100%" stopColor="#14b8a6" stopOpacity={0} />
              </linearGradient>
            </defs>
            {shared}
            <Area
              isAnimationActive={false}
              dataKey={kind === "worth" ? "worth" : "balance"}
              name={kind === "worth" ? "خالص دارایی" : "مجموع موجودی"}
              type="monotone"
              stroke="#14b8a6"
              strokeWidth={2.6}
              fill={`url(#balance-${kind})`}
              dot={{ r: 3, fill: "#14b8a6" }}
              connectNulls={false}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
export function Distribution({ s }: { s: State }) {
  const data = s.accounts
    .filter((a) => a.balance > 0)
    .map((a) => ({ name: a.name, value: a.balance, color: a.color }));
  if (!data.length)
    return (
      <Empty
        title="توزیع دارایی هنوز مشخص نیست"
        description="حسابی با موجودی بیشتر از صفر اضافه کنید."
      />
    );
  return (
    <div className="distribution">
      <div className="donut" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              isAnimationActive={false}
              data={data}
              dataKey="value"
              innerRadius="65%"
              outerRadius="90%"
              paddingAngle={3}
              stroke="none"
            >
              {data.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(v) =>
                money(typeof v === "number" ? v : 0, s.settings.currency)
              }
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="distribution-legend">
        {data.map((d) => (
          <div key={d.name}>
            <span>
              <i className="color-dot" style={{ background: d.color }} />
              {d.name}
            </span>
            <strong>{money(d.value, s.settings.currency)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
