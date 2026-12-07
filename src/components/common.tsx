import { useState, type ReactNode, type ChangeEvent } from "react";
import { ArrowUpLeft, CircleHelp, Inbox } from "lucide-react";
import { currencyScale, groupAmount, majorAmount } from "../lib/format";
import { useData } from "../data/context";
import { Button } from "./ui/button";
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function MoneyInput({
  name,
  value = 0,
  required = true,
  label,
}: {
  name: string;
  value?: number;
  required?: boolean;
  label?: string;
}) {
  const { currency } = useData();
  const [text, setText] = useState(() =>
    groupAmount(String(majorAmount(value, currency))),
  );
  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const initial = input.value;
    const start = input.selectionStart ?? initial.length;
    const remaining = initial.slice(start).replace(/[,٬\s]/g, "").length;
    const next = groupAmount(initial);
    setText(next);
    let caret = next.length;
    for (let i = remaining; i > 0 && caret > 0;) {
      caret--;
      if (next[caret] !== ",") i--;
    }
    // Update before the parent form reads its live preview, even when only a comma was removed.
    input.value = next;
    input.setSelectionRange(caret, caret);
  }
  return (
    <input
      name={name}
      aria-label={label}
      value={text}
      onChange={change}
      inputMode={currencyScale(currency) ? "decimal" : "numeric"}
      dir="ltr"
      required={required}
      autoComplete="off"
    />
  );
}
export function Empty({
  title = "هنوز اطلاعاتی ثبت نشده",
  description = "با اولین ثبت، تصویر مالی شما اینجا شکل می‌گیرد.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Inbox size={29} strokeWidth={1.4} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Stat({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: number | null;
  hint: string;
  accent?: boolean;
}) {
  const { moneyNumber, unit } = useData();
  return (
    <div className={`stat ${accent ? "accent" : ""}`}>
      <div className="stat-label">
        {label}
        <span title={hint}>
          <CircleHelp size={14} />
        </span>
      </div>
      <strong>
        {moneyNumber(value)}
        <small>{value === null ? "" : unit}</small>
      </strong>
      <p>{hint}</p>
    </div>
  );
}
export function Panel({
  title,
  subtitle,
  children,
  action,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-action">{action}</div>
    </div>
  );
}
export function TextLink({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick}>
      {children}
      <ArrowUpLeft size={15} />
    </Button>
  );
}
export function Check({
  name,
  label,
  checked = false,
}: {
  name: string;
  label: string;
  checked?: boolean;
}) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={checked} />
      <span>{label}</span>
    </label>
  );
}
