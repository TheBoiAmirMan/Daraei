import { useState } from "react";
import {
  LayoutDashboard,
  Wallet,
  CalendarDays,
  Banknote,
  ShoppingBag,
  HandCoins,
  ChartNoAxesCombined,
  Settings as SettingsIcon,
  ChevronLeft,
  Menu,
} from "lucide-react";
import { DataProvider } from "./data/context";
import { Dashboard } from "./features/dashboard";
import { Accounts } from "./features/accounts";
import { Monthly } from "./features/monthly";
import { Incomes } from "./features/incomes";
import { Wishlist } from "./features/wishlist";
import { Debts } from "./features/debts";
import { Reports } from "./features/reports";
import { Settings } from "./features/settings";
const navigation = [
  { id: "home", label: "خانه", Icon: LayoutDashboard },
  { id: "accounts", label: "حساب‌های من", Icon: Wallet },
  { id: "monthly", label: "ثبت ماهانه", Icon: CalendarDays },
  { id: "incomes", label: "درآمدها", Icon: Banknote },
  { id: "wishlist", label: "خریدهای من", Icon: ShoppingBag },
  { id: "debts", label: "بدهی‌ها و طلب‌ها", Icon: HandCoins },
  { id: "reports", label: "گزارش‌ها", Icon: ChartNoAxesCombined },
  { id: "settings", label: "تنظیمات", Icon: SettingsIcon },
];
export default function App() {
  const [page, setPage] = useState("home");
  const [compact, setCompact] = useState(false);
  const navigate = (id: string) => {
    setPage(id);
    window.scrollTo(0, 0);
  };
  const content =
    page === "home" ? (
      <Dashboard navigate={navigate} />
    ) : page === "accounts" ? (
      <Accounts />
    ) : page === "monthly" ? (
      <Monthly />
    ) : page === "incomes" ? (
      <Incomes />
    ) : page === "wishlist" ? (
      <Wishlist />
    ) : page === "debts" ? (
      <Debts />
    ) : page === "reports" ? (
      <Reports />
    ) : (
      <Settings />
    );
  return (
    <DataProvider>
      <div className={`app-shell ${compact ? "compact" : ""}`}>
        <aside className="sidebar">
          <button
            className="brand"
            aria-label="دارایی، خانه"
            onClick={() => navigate("home")}
          >
            <img className="brand-icon" src="/brand/daraei-icon.png" alt="" />
            <img
              className="brand-type"
              src="/brand/daraei-persian-white.png"
              alt="دارایی"
            />
          </button>

          <nav aria-label="منوی اصلی">
            {navigation.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={page === id ? "active" : ""}
                aria-current={page === id ? "page" : undefined}
                title={label}
              >
                <Icon size={20} strokeWidth={1.7} />
                <span>{label}</span>
                {page === id && (
                  <ChevronLeft className="nav-chevron" size={15} />
                )}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="app-version">
              <span>Daraei</span>
              <span>v1.0.1</span>
            </div>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="icon-button ghost menu-toggle"
                aria-label="جمع کردن منو"
                onClick={() => setCompact((v) => !v)}
              >
                <Menu size={19} />
              </button>

              <strong>{navigation.find((n) => n.id === page)?.label}</strong>
            </div>
          </header>
          <main className="main" key={page}>
            <div className="page-content">{content}</div>
          </main>
        </div>
      </div>
    </DataProvider>
  );
}
