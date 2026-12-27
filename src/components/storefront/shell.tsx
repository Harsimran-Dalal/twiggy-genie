"use client";
import { PanelLeft, X } from "lucide-react";
import {
  useState,
  useEffect,
  useRef,
  createContext,
  useContext,
  useMemo,
} from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { saveWish } from "@/lib/genie-wish";
import { GenieAvatar } from "@/components/genie/mascot";
import {
  listenCart,
  readCartSnapshot,
  forgetCartRequest,
} from "@/hooks/use-cart";
import Link, { useLinkStatus } from "next/link";
import {
  Compass,
  History,
  MessageCircle,
  ShoppingBag,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "./brand";

const destinations = [
  {
    href: "/genie",
    label: "Chat with Genie",
    short: "Chat",
    icon: MessageCircle,
  },
  {
    href: "/discover",
    label: "Discover restaurants",
    short: "Discover",
    icon: Compass,
  },
  { href: "/cart", label: "Cart", short: "Cart", icon: ShoppingBag },
  { href: "/orders", label: "My orders", short: "Orders", icon: History },
  {
    href: "/preferences",
    label: "Preferences",
    short: "Preferences",
    icon: SlidersHorizontal,
  },
  { href: "/profile", label: "Profile", short: "Profile", icon: UserRound },
] as const;

export type StorefrontPage = (typeof destinations)[number]["href"];

const Chrome = createContext<{
  sidebar: HTMLElement | null;
  action: HTMLElement | null;
  setCount: (count: number) => void;
} | null>(null);
function PendingNavigation() {
  const { pending } = useLinkStatus();
  return pending ? (
    <i className="nav-pending" data-nav-pending aria-hidden />
  ) : null;
}
export function StorefrontFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const active = pathname.startsWith("/restaurants/")
    ? "/discover"
    : pathname === "/checkout"
      ? "/cart"
      : pathname.startsWith("/orders/")
        ? "/orders"
        : pathname;
  const [mini, setMini] = useState(false),
    [qty, setQty] = useState(0);
  const [sidebar, setSidebar] = useState<HTMLDivElement | null>(null),
    [action, setAction] = useState<HTMLDivElement | null>(null);
  const chrome = useMemo(
    () => ({ sidebar, action, setCount: setQty }),
    [sidebar, action],
  );
  const router = useRouter();
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  useEffect(() => {
    let version = 0;
    const refresh = (cart?: Awaited<ReturnType<typeof readCartSnapshot>>) => {
      const latest = ++version;
      const accept = (
        snapshot: Awaited<ReturnType<typeof readCartSnapshot>>,
      ) => {
        if (latest === version)
          setQty(
            snapshot.items.reduce((count, item) => count + item.quantity, 0),
          );
      };
      if (cart) accept(cart);
      else
        void readCartSnapshot()
          .then(accept)
          .catch(() => {});
    };
    const deferred = window.setTimeout(refresh, 0);
    const stop = listenCart(refresh);
    return () => {
      version++;
      clearTimeout(deferred);
      stop();
      forgetCartRequest();
    };
  }, []);
  return (
    <div
      data-mini={mini}
      className="shell mx-auto min-h-dvh max-w-[1800px] lg:grid lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)]"
    >
      <a
        href="#main-content"
        className="sr-only z-50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:rounded-lg focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <aside className="border-b border-border bg-card lg:sticky lg:top-0 lg:flex lg:h-dvh lg:min-h-0 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:pt-7 lg:pb-6">
          <Brand />
          <button
            className="collapse-nav hidden lg:grid"
            aria-label={mini ? "Expand navigation" : "Collapse navigation"}
            onClick={() => setMini(!mini)}
          >
            <PanelLeft size={17} />
          </button>
          <div ref={setAction} className="contents" />
        </div>
        <nav
          aria-label="Storefront"
          className="grid grid-cols-6 gap-0.5 px-1 pb-2 sm:px-4 lg:grid-cols-1 lg:gap-1 lg:px-4 lg:pb-4"
        >
          {destinations.map(({ href, label, short, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              aria-current={active === href ? "page" : undefined}
              title={label}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse" && href !== active)
                  hoverTimer.current = setTimeout(
                    () => router.prefetch(href),
                    90,
                  );
              }}
              onPointerLeave={() => clearTimeout(hoverTimer.current)}
              onFocus={() => {
                if (href !== active) router.prefetch(href);
              }}
              data-bag={href === "/cart" ? "" : undefined}
              aria-label={label}
              className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[10px] font-semibold leading-tight hover:bg-muted sm:text-xs lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm ${active === href ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
            >
              <PendingNavigation />
              <Icon size={17} strokeWidth={1.9} aria-hidden />
              <span className="lg:hidden">{short}</span>
              <span className="hidden lg:inline">{label}</span>
              {href === "/cart" && !!qty && (
                <b key={qty} className="badge">
                  {qty}
                </b>
              )}
            </Link>
          ))}
        </nav>
        <div ref={setSidebar} />
        <Link className="profile-link hidden lg:flex" href="/profile">
          <UserRound size={18} />
          Your account
        </Link>
      </aside>
      <main id="main-content" tabIndex={-1} className="min-w-0 outline-none">
        <Chrome.Provider value={chrome}>{children}</Chrome.Provider>
        {["/discover", "/cart", "/orders"].includes(active) && (
          <FloatingGenie />
        )}
      </main>
    </div>
  );
}

export function StorefrontShell({
  children,
  sidebar,
  mobileAction,
  count,
}: {
  children: ReactNode;
  sidebar?: ReactNode;
  mobileAction?: ReactNode;
  count?: number;
}) {
  const chrome = useContext(Chrome);
  const setCount = chrome?.setCount;
  useEffect(() => {
    if (count !== undefined) setCount?.(count);
  }, [setCount, count]);
  return (
    <>
      {chrome?.sidebar && sidebar && createPortal(sidebar, chrome.sidebar)}
      {chrome?.action &&
        mobileAction &&
        createPortal(mobileAction, chrome.action)}
      {children}
    </>
  );
}

function FloatingGenie() {
  const path = usePathname();
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem("dismiss-hint")) return;
    const timer = setTimeout(() => setHint(true), 3200);
    return () => clearTimeout(timer);
  }, []);
  const restaurant = path.match(/^\/restaurants\/(R\d{3})$/)?.[1];
  return (
    <div className="floating">
      {hint && (
        <button
          aria-label="Dismiss Genie hint"
          onClick={() => {
            sessionStorage.setItem("dismiss-hint", "1");
            setHint(false);
          }}
        >
          {restaurant
            ? "Explore this menu?"
            : path === "/cart"
              ? "Check your total?"
              : path.startsWith("/orders")
                ? "Order again?"
                : "Need help choosing?"}
          <X size={14} />
        </button>
      )}
      <Link
        href="/genie?new=1"
        aria-label="Ask Genie"
        onClick={() =>
          saveWish(
            restaurant
              ? "Show menu for " + restaurant
              : path === "/cart"
                ? "What's my total?"
                : path.startsWith("/orders")
                  ? "Order my usual"
                  : "Recommend a meal that fits my preferences",
          )
        }
      >
        <GenieAvatar size={54} />
      </Link>
    </div>
  );
}
