import {
  useState,
  type ReactNode,
  type ChangeEvent,
  type SyntheticEvent,
} from "react";
import { ChevronLeft, CircleHelp, Inbox } from "lucide-react";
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
  currencyCode,
}: {
  name: string;
  value?: number | null;
  required?: boolean;
  label?: string;
  currencyCode?: string;
}) {
  const { currency: baseCurrency } = useData();
  const currency = currencyCode ?? baseCurrency;
  const [text, setText] = useState(() =>
    value === null ? "" : groupAmount(String(majorAmount(value, currency))),
  );
  function selectZero(event: SyntheticEvent<HTMLInputElement>) {
    if (event.currentTarget.value === "0") event.currentTarget.select();
  }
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
      onFocus={selectZero}
      onClick={selectZero}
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
  description,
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
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
export function Stat({
  label,
  value,
  hint,
  accent = false,
  signed = false,
}: {
  label: string;
  value: number | null;
  hint?: string;
  accent?: boolean;
  signed?: boolean;
}) {
  const { moneyNumber, unit } = useData();
  return (
    <div className={`stat ${accent ? "accent" : ""}`}>
      <div className="stat-label">
        {label}
        {hint && (
          <span title={hint}>
            <CircleHelp size={14} />
          </span>
        )}
      </div>
      <strong className={signed ? financialTone(value) : undefined}>
        <bdi>
          {signed && value !== null && value > 0 ? "+" : ""}
          {moneyNumber(value)}
        </bdi>
        <small>{value === null ? "" : unit}</small>
      </strong>
      {hint && <p>{hint}</p>}
    </div>
  );
}
export function financialTone(value: number | null) {
  if (value === null || value === 0) return undefined;
  return value > 0 ? "positive" : "danger";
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
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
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
      <ChevronLeft size={15} />
    </Button>
  );
}
export function MobileShortcut({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <Button className="mobile-shortcut" variant="outline" onClick={onClick}>
      {children}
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
