import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { financialHistory } from "../domain/history";
import { money } from "../lib/format";

export default function HistoryChart({
  rows,
}: {
  rows: ReturnType<typeof financialHistory>;
}) {
  return (
    <div className="chart" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={rows}
          margin={{ top: 12, right: 0, bottom: 10, left: 12 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--border)"
            strokeDasharray="3 5"
          />
          <XAxis
            dataKey="date"
            reversed
            tick={{ fill: "var(--secondary)", fontSize: 10 }}
            minTickGap={45}
          />
          <YAxis
            orientation="right"
            width={70}
            tick={{ fill: "var(--secondary)", fontSize: 10 }}
            tickFormatter={(v) =>
              new Intl.NumberFormat("fa", { notation: "compact" }).format(v)
            }
          />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              direction: "rtl",
            }}
            formatter={(v) => money(typeof v === "number" ? v : null, "IRT")}
            labelFormatter={(_, payload) => {
              const row = payload[0]?.payload;
              return row
                ? row.date +
                    " · " +
                    (row.source === "detailed"
                      ? "تفصیلی"
                      : row.period === "annual"
                        ? "خلاصه سالانه"
                        : "خلاصه ماهانه")
                : "";
            }}
          />
          <Line
            dataKey="assets"
            name="دارایی تاریخی"
            stroke="var(--chart-main)"
            strokeWidth={2}
            dot={{ r: 3 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
