import type { CSSProperties, ReactNode } from "react";

export type IconName =
  | "home"
  | "dumbbell"
  | "utensils"
  | "chart"
  | "users"
  | "watch"
  | "settings"
  | "plus"
  | "flame"
  | "droplet"
  | "scale"
  | "sparkles"
  | "camera"
  | "search"
  | "check"
  | "x"
  | "trash"
  | "logout"
  | "heart"
  | "footsteps"
  | "moon"
  | "info"
  | "alert"
  | "video"
  | "arrowRight"
  | "arrowLeft"
  | "chevronLeft"
  | "chevronRight"
  | "calendar"
  | "target"
  | "trophy"
  | "userPlus"
  | "share"
  | "shield"
  | "download"
  | "upload"
  | "bluetooth"
  | "clock"
  | "edit"
  | "leaf"
  | "lock"
  | "run"
  | "stretch"
  | "circleCheck";

const PATHS: Record<IconName, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></>,
  dumbbell: <><path d="M6.5 6.5v11M3 9v6M17.5 6.5v11M21 9v6M6.5 12h11" /></>,
  utensils: <><path d="M4 3v7a2.5 2.5 0 0 0 5 0V3M6.5 3v18" /><path d="M17 21V3c-2 2-3 4.5-3 8 0 2 1 3.5 3 3.5" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.5a5.5 5.5 0 0 1 4 5.5" /></>,
  watch: <><circle cx="12" cy="12" r="6" /><path d="M9 5.5 9.7 2h4.6L15 5.5M9 18.5 9.7 22h4.6L15 18.5M12 9v3l2 1.5" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  flame: <><path d="M12 22c4 0 7-2.7 7-6.7 0-3.2-2-5.4-4-7.3-.6 1.2-1.5 2-2.5 2.4.3-2.8-1-5.7-3.2-7.4-.2 3.4-4.3 5.7-4.3 11.3C5 18.8 8 22 12 22z" /></>,
  droplet: <><path d="M12 2.8c3.2 4 6.2 7.2 6.2 11.2a6.2 6.2 0 0 1-12.4 0C5.8 10 8.8 6.8 12 2.8z" /></>,
  scale: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M8 10a4 4 0 0 1 8 0M12 10l1.5-2.5" /></>,
  sparkles: <><path d="M12 3l1.7 4.6L18 9.3l-4.3 1.7L12 15.6l-1.7-4.6L6 9.3l4.3-1.7L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15zM5 14l.7 1.8L7.5 16.5l-1.8.7L5 19l-.7-1.8L2.5 16.5l1.8-.7L5 14z" /></>,
  camera: <><path d="M4 7.5h3l1.5-2.5h7L17 7.5h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z" /><circle cx="12" cy="13.5" r="3.6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  x: <><path d="M6 6l12 12M18 6 6 18" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></>,
  logout: <><path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9" /></>,
  heart: <><path d="M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2z" /></>,
  footsteps: <><path d="M7.5 4c1.7 0 2.5 2 2.5 4.5S9 13 7.5 13 5 11.5 5 8.5 5.8 4 7.5 4zM6 15.5c1 0 2 .7 2 2s-.8 2.5-2 2.5-2-.8-2-2 .8-2.5 2-2.5zM16.5 8c1.7 0 2.5 2 2.5 4.5S18 17 16.5 17 14 15.5 14 12.5 14.8 8 16.5 8zM17 19c1 0 2-.2 2 1s-1.2 1.5-2.2 1.5-.8-.7-.8-1.5.8-1 1-1z" /></>,
  moon: <><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  alert: <><path d="M12 3 2.5 20h19L12 3z" /><path d="M12 9.5v4.5M12 17h.01" /></>,
  video: <><rect x="2.5" y="6" width="13" height="12" rx="2.5" /><path d="m15.5 10.5 6-3.5v10l-6-3.5" /></>,
  arrowRight: <><path d="M4 12h16M14 6l6 6-6 6" /></>,
  arrowLeft: <><path d="M20 12H4M10 6l-6 6 6 6" /></>,
  chevronLeft: <><path d="m15 5-7 7 7 7" /></>,
  chevronRight: <><path d="m9 5 7 7-7 7" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>,
  trophy: <><path d="M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6" /></>,
  userPlus: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" /></>,
  share: <><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6" /></>,
  shield: <><path d="M12 3 4.5 6v6c0 4.3 3 7.6 7.5 9 4.5-1.4 7.5-4.7 7.5-9V6L12 3z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  download: <><path d="M12 4v11M7.5 11 12 15.5 16.5 11M4 20h16" /></>,
  upload: <><path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M4 20h16" /></>,
  bluetooth: <><path d="m7 7 10 10-5 4V3l5 4L7 17" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  edit: <><path d="M4 20h4l11-11-4-4L4 16v4zM13.5 6.5l4 4" /></>,
  leaf: <><path d="M20 4c-9 0-15 4-15 11 0 2 .6 3.6 1.6 5C10 16 13 13 17 11.5c-3 2.4-6 5-8.5 8.5" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  run: <><circle cx="15" cy="4.5" r="2" /><path d="m9 21 2.5-5.5-3-2.5 1.5-4 3.5 1 2.5 2.5 2.5.5M11.5 15.5 15 14l1.5 7M8.5 9 5 10.5" /></>,
  stretch: <><circle cx="12" cy="4.5" r="2" /><path d="M12 7v5M12 9l-5-2M12 9l5-2M12 12l-4 4-2 4M12 12l4 4 2 4M8 11l4 1 4-1" /></>,
  circleCheck: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.7 2.7L16 9.5" /></>,
};

export function Icon({ name, size = 20, strokeWidth = 1.8, className, style }: { name: IconName; size?: number; strokeWidth?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {PATHS[name]}
    </svg>
  );
}

export function LogoMark({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`brand-mark${dark ? " dark" : ""}`} aria-hidden="true">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
        <rect x="3" y="9" width="4.4" height="11" rx="2.2" />
        <rect x="9.8" y="4" width="4.4" height="16" rx="2.2" />
        <rect x="16.6" y="11.5" width="4.4" height="8.5" rx="2.2" />
      </svg>
    </span>
  );
}

export function Brand({ href = "/", sub, dark = false }: { href?: string; sub?: string; dark?: boolean }) {
  return (
    <a href={href} className="brand" aria-label="Cadence home">
      <LogoMark dark={dark} />
      <span>
        cadence
        {sub ? <span className="brand-sub">{sub}</span> : null}
      </span>
    </a>
  );
}
