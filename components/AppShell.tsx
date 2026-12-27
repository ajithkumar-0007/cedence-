"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, LogoMark, type IconName } from "./icons";

type NavItem = { href: string; label: string; icon: IconName };

const DAILY: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "home" },
  { href: "/exercises", label: "Train", icon: "dumbbell" },
  { href: "/meals", label: "Food", icon: "utensils" },
  { href: "/progress", label: "Progress", icon: "chart" },
];
const MORE: NavItem[] = [
  { href: "/social", label: "Social", icon: "users" },
  { href: "/wearables", label: "Wearables", icon: "watch" },
  { href: "/settings", label: "Settings", icon: "settings" },
];
const MOBILE: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "home" },
  { href: "/exercises", label: "Train", icon: "dumbbell" },
  { href: "/meals", label: "Meals", icon: "utensils" },
  { href: "/progress", label: "Progress", icon: "chart" },
  { href: "/social", label: "Social", icon: "users" },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppShell({
  user,
  incoming = 0,
  children,
}: {
  user: { name: string; username: string };
  incoming?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    window.scrollTo(0, 0);
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <aside className="sidebar" aria-label="Main navigation">
        <Link href="/dashboard" className="brand" aria-label="Cadence today">
          <LogoMark />
          <span>cadence</span>
        </Link>
        <nav className="side-nav">
          <span className="side-group-label">Daily</span>
          {DAILY.map((item) => (
            <Link key={item.href} href={item.href} className={`side-link${isActive(item.href) ? " active" : ""}`} aria-current={isActive(item.href) ? "page" : undefined}>
              <Icon name={item.icon} size={19} />
              {item.label}
            </Link>
          ))}
          <span className="side-group-label">Together</span>
          {MORE.map((item) => (
            <Link key={item.href} href={item.href} className={`side-link${isActive(item.href) ? " active" : ""}`} aria-current={isActive(item.href) ? "page" : undefined}>
              <Icon name={item.icon} size={19} />
              {item.label}
              {item.href === "/social" && incoming > 0 ? <span className="badge-dot">{incoming}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="side-cta">
          <Link href="/meals/new" className="btn btn-accent">
            <Icon name="camera" size={18} />
            Log a meal
          </Link>
        </div>
        <div className="side-user">
          <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
          <div className="grow">
            <div className="side-user-name">{user.name}</div>
            <div className="side-user-handle">@{user.username}</div>
          </div>
          <button className="side-logout" type="button" onClick={signOut} disabled={signingOut} aria-label="Sign out" title="Sign out">
            {signingOut ? <span className="btn-spinner" aria-hidden="true" /> : <Icon name="logout" size={18} />}
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-top">
          <Link href="/dashboard" className="brand" aria-label="Cadence today">
            <LogoMark />
            <span>cadence</span>
          </Link>
          <div className="mobile-top-actions">
            <Link href="/meals/new" className="btn btn-accent btn-sm" aria-label="Log a meal">
              <Icon name="plus" size={16} />
              Log
            </Link>
            <Link href="/settings" className="avatar" aria-label="Settings">
              {initials(user.name)}
            </Link>
          </div>
        </header>
        <main id="main" className="main-area" tabIndex={-1} ref={mainRef}>
          <div key={pathname} className="route-enter">
            {children}
          </div>
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Primary mobile navigation">
        {MOBILE.map((item) => (
          <Link key={item.href} href={item.href} className={`bottom-link${isActive(item.href) ? " active" : ""}`} aria-current={isActive(item.href) ? "page" : undefined}>
            <Icon name={item.icon} size={21} />
            {item.label}
            {item.href === "/social" && incoming > 0 ? <span className="badge-dot">{incoming}</span> : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
