import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { repository, type Envelope } from "./repository";
import { stateSchema, type State } from "../domain/model";
import { Button } from "../components/ui/button";
import { amount, currencyLabel, money, moneyNumber } from "../lib/format";
type Context = {
  s: State;
  path: string;
  busy: boolean;
  commit: (edit: (s: State) => void, restore?: boolean) => Promise<boolean>;
  notify: (message: string) => void;
};
const DataContext = createContext<Context | null>(null);
export function DataProvider({ children }: { children: ReactNode }) {
  const [envelope, setEnvelope] = useState<Envelope>();
  const current = useRef<Envelope | undefined>(undefined);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const notify = (message: string) => setToast(message);
  useEffect(() => {
    repository
      .load()
      .then((e) => {
        current.current = e;
        setEnvelope(e);
      })
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const system = localStorage.getItem("daraei-system-theme") === "true";
      document.documentElement.dataset.theme = system
        ? media.matches
          ? "dark"
          : "light"
        : (envelope?.data.settings.theme ?? "dark");
    };
    applyTheme();
    media.addEventListener("change", applyTheme);
    window.addEventListener("daraei-theme", applyTheme);
    return () => {
      media.removeEventListener("change", applyTheme);
      window.removeEventListener("daraei-theme", applyTheme);
    };
  }, [envelope]);
  async function commit(edit: (s: State) => void, restore = false) {
    if (lock.current || !current.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      const next = structuredClone(current.current.data);
      edit(next);
      stateSchema.parse(next);
      const e = await repository.save(next, current.current.revision, restore);
      current.current = e;
      setEnvelope(e);
      notify(e.warning || "اطلاعات با موفقیت ذخیره شد.");
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      notify(
        message.startsWith("[")
          ? "اطلاعات معتبر نیست؛ مبالغ، تاریخ‌ها و فیلدهای الزامی را بررسی کنید."
          : message,
      );
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (error)
    return (
      <div className="boot">
        <h1>ارتباط با اطلاعات برقرار نشد</h1>
        <p>{error}</p>
        <Button onClick={() => location.reload()}>تلاش دوباره</Button>
      </div>
    );
  if (!envelope)
    return (
      <div className="boot">
        <div className="loading-dot" />
        <p>در حال باز کردن دارایی…</p>
      </div>
    );
  return (
    <DataContext.Provider
      value={{ s: envelope.data, path: envelope.path, busy, commit, notify }}
    >
      {children}
      {toast && (
        <div className="toast" role="status" onClick={() => setToast("")}>
          {toast}
        </div>
      )}
    </DataContext.Provider>
  );
}
export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error("DataProvider missing");
  const currency = value.s.settings.currency;
  return {
    ...value,
    currency,
    unit: currencyLabel(currency),
    money: (n: number | null | undefined) => money(n, currency),
    moneyNumber: (n: number | null | undefined) => moneyNumber(n, currency),
    amount: (v: FormDataEntryValue | null, signed = false) =>
      amount(v, signed, currency),
  };
}
