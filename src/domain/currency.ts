import type { State } from "./model";
import { currencyScale } from "../lib/format";

export function changeCurrency(state: State, currency: string) {
  const delta =
    currencyScale(currency) - currencyScale(state.settings.currency);
  const factor = 10 ** Math.abs(delta);
  function rescale(value: number) {
    if (delta < 0 && value % factor !== 0)
      throw new Error(
        "بعضی مبالغ برای واحد انتخابی رقم اعشار اضافی دارند. ابتدا آن مبالغ را اصلاح کنید.",
      );
    const result = delta < 0 ? value / factor : value * factor;
    if (Math.abs(result) > 1e12)
      throw new Error(
        "بعضی مبالغ در واحد انتخابی از محدوده مجاز خارج می‌شوند.",
      );
    return result;
  }
  for (const row of [...state.accounts, ...state.snapshots])
    row.balance = rescale(row.balance);
  for (const row of [...state.incomes, ...state.adjustments, ...state.payments])
    row.amount = rescale(row.amount);
  for (const row of state.debts) {
    row.initial = rescale(row.initial);
    row.remaining = rescale(row.remaining);
  }
  for (const row of state.wishes) row.price = rescale(row.price);
  for (const key of ["reserve", "commitments", "expectedSalary"] as const)
    state.settings[key] = rescale(state.settings[key]);
  state.settings.currency = currency;
}
