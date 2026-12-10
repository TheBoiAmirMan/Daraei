import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import {
  Home,
  CalendarDays,
  ShoppingBag,
  HandCoins,
  Settings,
} from "lucide-react";
export const destinations = [
  { id: "home", label: "خانه", Icon: Home },
  { id: "monthly", label: "ماهانه", Icon: CalendarDays },
  { id: "wishlist", label: "خریدها", Icon: ShoppingBag },
  { id: "debts", label: "بدهی و طلب", Icon: HandCoins },
  { id: "settings", label: "تنظیمات", Icon: Settings },
] as const;
export type Destination = (typeof destinations)[number]["id"];
const dockOrder: Destination[] = [
  "monthly",
  "wishlist",
  "home",
  "debts",
  "settings",
];
export function Navigation({
  active,
  navigate,
  compact,
}: {
  active: Destination;
  navigate: (id: Destination) => void;
  compact: boolean;
}) {
  const reduced = useReducedMotion();
  function items(mobile: boolean) {
    const ordered = mobile
      ? dockOrder.map((id) => destinations.find((d) => d.id === id)!)
      : destinations;
    return ordered.map(({ id, label, Icon }) => (
      <motion.button
        type="button"
        key={id}
        className={active === id ? "active" : ""}
        aria-current={active === id ? "page" : undefined}
        aria-label={label}
        onClick={() => navigate(id)}
        whileTap={reduced ? undefined : { scale: 0.96 }}
      >
        <span className="navigation-icon">
          <Icon
            size={mobile && id === "home" ? 24 : 22}
            strokeWidth={1.7}
            aria-hidden="true"
          />
        </span>
        {active === id && (
          <motion.span
            className="navigation-indicator"
            layoutId={mobile ? "dock-active" : "sidebar-active"}
            transition={{ duration: reduced ? 0 : 0.23 }}
          />
        )}
        <span className="navigation-label">{label}</span>
        {!mobile && compact && (
          <span className="navigation-tooltip" role="tooltip">
            {label}
          </span>
        )}
      </motion.button>
    ));
  }
  return (
    <>
      <aside className="sidebar" id="app-sidebar">
        <button
          className="brand"
          aria-label="دارایی، خانه"
          onClick={() => navigate("home")}
        >
          <img className="brand-icon" src="/brand/logo-mark.webp" alt="" />
          <img
            className="brand-type"
            src="/brand/logo-wordmark.webp"
            alt="دارایی"
          />
        </button>
        <LayoutGroup id="desktop-navigation">
          <nav aria-label="منوی اصلی">{items(false)}</nav>
        </LayoutGroup>
      </aside>
      <LayoutGroup id="mobile-navigation">
        <nav className="mobile-nav" aria-label="ناوبری موبایل">
          {items(true)}
        </nav>
      </LayoutGroup>
    </>
  );
}
