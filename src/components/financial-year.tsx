import { useState } from "react";
import { Plus } from "lucide-react";
import type { State } from "../domain/model";
import { financialYears } from "../domain/history";
import { currentMonth, digits, number } from "../lib/format";
import { useData } from "../data/context";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { Field } from "./common";
export function FinancialYear({
  s,
  value,
  onChange,
  all = false,
  allowCreate = false,
}: {
  s: State;
  value: string;
  onChange: (year: string) => void;
  all?: boolean;
  allowCreate?: boolean;
}) {
  const { commit, busy } = useData();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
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
        {allowCreate && (
          <Button
            className="year-create"
            variant="outline"
            aria-label="افزودن سال مالی"
            title="افزودن سال مالی"
            onClick={() => {
              setError("");
              setCreating(true);
            }}
          >
            <Plus size={16} />
            <span>افزودن سال مالی</span>
          </Button>
        )}
      </div>
      {creating && (
        <Modal title="افزودن سال مالی" onClose={() => setCreating(false)}>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const year = Number(
                digits(String(form.get("year") ?? "")).trim(),
              );
              if (!Number.isInteger(year) || year < 1300 || year > 1499) {
                setError("سال را بین ۱۳۰۰ تا ۱۴۹۹ وارد کنید.");
                return;
              }
              if (years.includes(String(year))) {
                setError("این سال مالی قبلاً اضافه شده است.");
                return;
              }
              if (
                await commit((draft) => {
                  if (!draft.settings.financialYears.includes(year))
                    draft.settings.financialYears.push(year);
                })
              ) {
                onChange(String(year));
                setCreating(false);
              }
            }}
          >
            <Field label="سال شمسی">
              <input
                name="year"
                inputMode="numeric"
                autoFocus
                required
                defaultValue={String(Number(currentMonth().slice(0, 4)) - 1)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "financial-year-error" : undefined}
                onChange={() => setError("")}
              />
            </Field>
            {error && (
              <p id="financial-year-error" className="warning" role="alert">
                {error}
              </p>
            )}
            <Button disabled={busy}>افزودن سال</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
