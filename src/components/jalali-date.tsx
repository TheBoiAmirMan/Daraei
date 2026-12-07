import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { digits, months, number, today } from "../lib/format";
import { jalaliMonthDays, jalaliMonthWeekday } from "../lib/jalali";
export function JalaliDateInput({
  name,
  value = "",
  required = false,
}: {
  name: string;
  value?: string;
  required?: boolean;
}) {
  const [text, setText] = useState(value),
    [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number((value || today()).slice(0, 4))),
    [month, setMonth] = useState(Number((value || today()).slice(5, 7)));
  function move(delta: number) {
    let m = month + delta,
      y = year;
    if (m === 0) {
      m = 12;
      y--;
    }
    if (m === 13) {
      m = 1;
      y++;
    }
    if (y >= 1300 && y <= 1499) {
      setMonth(m);
      setYear(y);
    }
  }
  return (
    <div className="jalali-input">
      <div className="input-action">
        <input
          name={name}
          dir="ltr"
          value={text}
          placeholder="۱۴۰۵/۰۹/۱۴"
          required={required}
          onChange={(e) => setText(digits(e.target.value))}
        />
        <button
          type="button"
          className="button outline icon-button"
          aria-label="باز کردن تقویم شمسی"
          aria-expanded={open}
          onClick={(e) => {
            e.preventDefault();
            setOpen(!open);
          }}
        >
          <CalendarDays size={17} />
        </button>
      </div>
      {open && (
        <div className="jalali-calendar">
          <div className="calendar-heading">
            <button
              type="button"
              className="icon-button ghost"
              aria-label="ماه قبل"
              onClick={() => move(-1)}
            >
              <ChevronRight size={17} />
            </button>
            <select
              aria-label="ماه تقویم"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {months.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="سال تقویم"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {Array.from({ length: 200 }, (_, i) => 1300 + i).map((y) => (
                <option key={y} value={y}>
                  {number(y).replace(/٬/g, "")}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="icon-button ghost"
              aria-label="ماه بعد"
              onClick={() => move(1)}
            >
              <ChevronLeft size={17} />
            </button>
          </div>
          <div className="calendar-grid">
            {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((w, i) => (
              <span key={"w" + i}>{w}</span>
            ))}
            {Array.from({ length: jalaliMonthWeekday(year, month) }, (_, i) => (
              <span key={"s" + i} />
            ))}
            {Array.from({ length: jalaliMonthDays(year, month) }, (_, i) => {
              const key = `${year}/${String(month).padStart(2, "0")}/${String(i + 1).padStart(2, "0")}`;
              return (
                <button
                  key={i}
                  type="button"
                  className={key === text ? "selected" : ""}
                  onClick={() => {
                    setText(key);
                    setOpen(false);
                  }}
                >
                  {number(i + 1)}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="button ghost small full"
            onClick={() => {
              setText(today());
              setOpen(false);
            }}
          >
            امروز
          </button>
        </div>
      )}
    </div>
  );
}
