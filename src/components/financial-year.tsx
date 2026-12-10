import type { State } from "../domain/model";
import { financialYears } from "../domain/history";
import { number } from "../lib/format";
export function FinancialYear({
  s,
  value,
  onChange,
  all = false,
}: {
  s: State;
  value: string;
  onChange: (year: string) => void;
  all?: boolean;
}) {
  const years = financialYears(s);
  return (
    <>
      <div className="year-selector">
        <span>سال مالی</span>
        <select
          aria-label="سال مالی"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {all && (years.length > 1 || value === "all") && (
            <option value="all">همه سال‌ها</option>
          )}
          {years.map((y) => (
            <option key={y} value={y}>
              {number(Number(y)).replace(/٬/g, "")}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
