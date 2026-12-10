import { lazy, Suspense, useState } from "react";
import { MotionConfig } from "motion/react";
import { ArrowRight, Menu } from "lucide-react";
import { DataProvider } from "./data/context";
import { Dashboard } from "./features/dashboard";
import { Accounts } from "./features/accounts";
import { Monthly } from "./features/monthly";
import { Wishlist } from "./features/wishlist";
import { Debts } from "./features/debts";

import { Settings } from "./features/settings";
import {
  Navigation,
  destinations,
  type Destination,
} from "./components/navigation";
import { Button } from "./components/ui/button";
import { currentMonth } from "./lib/format";
const Reports = lazy(() =>
  import("./features/reports").then(({ Reports }) => ({ default: Reports })),
);

type View = Destination | "reports" | "accounts";
export default function App() {
  const [view, setView] = useState<View>("home");
  const [year, setYear] = useState(currentMonth().slice(0, 4));
  const [compact, setCompact] = useState(() => {
    try {
      const saved = localStorage.getItem("daraei-sidebar");
      return saved === null ? window.innerWidth <= 1000 : saved === "compact";
    } catch {
      return window.innerWidth <= 1000;
    }
  });
  const active = view === "reports" || view === "accounts" ? "home" : view;
  const navigate = (next: View) => {
    setView(next);
    window.scrollTo(0, 0);
  };
  const toggle = () => {
    const next = !compact;
    setCompact(next);
    try {
      localStorage.setItem("daraei-sidebar", next ? "compact" : "expanded");
    } catch {
      /* Storage can be unavailable. */
    }
  };
  return (
    <MotionConfig reducedMotion="user">
      <DataProvider>
        <div className={`app-shell ${compact ? "compact" : ""}`}>
          <Navigation active={active} navigate={navigate} compact={compact} />
          <header className="topbar">
            <div className="breadcrumb">
              <button
                type="button"
                className="icon-button ghost menu-toggle"
                onClick={toggle}
                aria-controls="app-sidebar"
                aria-expanded={!compact}
                aria-label={compact ? "باز کردن منو" : "جمع کردن منو"}
              >
                <Menu size={22} />
              </button>
              {view === "reports" || view === "accounts" ? (
                <Button variant="ghost" onClick={() => navigate("home")}>
                  <ArrowRight size={18} /> بازگشت به خانه
                </Button>
              ) : (
                <strong>
                  {destinations.find((d) => d.id === active)?.label}
                </strong>
              )}
            </div>
            <button
              className="brand mobile-brand"
              aria-label="دارایی، خانه"
              onClick={() => navigate("home")}
            >
              <img className="brand-icon" src="/brand/logo-mark.webp" alt="" />
            </button>
          </header>
          <main className="main" key={view}>
            <div className="page-content">
              {view === "home" ? (
                <Dashboard navigate={navigate} year={year} setYear={setYear} />
              ) : view === "accounts" ? (
                <Accounts />
              ) : view === "reports" ? (
                <Suspense
                  fallback={<p role="status">در حال بارگذاری گزارش‌ها…</p>}
                >
                  <Reports year={year} setYear={setYear} />
                </Suspense>
              ) : view === "monthly" ? (
                <Monthly year={year} setYear={setYear} />
              ) : view === "wishlist" ? (
                <Wishlist />
              ) : view === "debts" ? (
                <Debts />
              ) : (
                <Settings />
              )}
            </div>
          </main>
        </div>
      </DataProvider>
    </MotionConfig>
  );
}
