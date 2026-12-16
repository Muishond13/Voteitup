"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { liveConfigured, setMode, useApi } from "@/lib/api";
import type { Title } from "@/lib/types";

export function TicketLogo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 60 42" aria-hidden="true">
      <path
        d="M6 2h48a4 4 0 0 1 4 4v9a6 6 0 0 0 0 12v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-9a6 6 0 0 0 0-12V6a4 4 0 0 1 4-4z"
        fill="#C2401F"
      />
      <line x1="42" y1="6" x2="42" y2="36" stroke="#FFF8EE" strokeWidth="2" strokeDasharray="3 3" />
      <path d="M22 30V14m0 0-7 7m7-7 7 7" stroke="#FFF8EE" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <TicketLogo size={34} />
      <span className="font-display text-xl font-extrabold tracking-tight">Vote it Up</span>
    </span>
  );
}

export function DemoBanner() {
  const api = useApi();
  const router = useRouter();
  if (api?.mode !== "demo") return null;
  return (
    <p className="flex items-center justify-center gap-2 bg-ink px-4 py-1.5 text-center text-xs text-cream">
      Demo mode: sample data saved in this browser only.
      {liveConfigured && (
        <button
          className="font-semibold text-popcorn underline-offset-2 hover:underline"
          onClick={() => {
            setMode("live");
            router.push("/");
          }}
        >
          Exit demo
        </button>
      )}
    </p>
  );
}

export function Header({ back, title, action }: { back?: string; title: ReactNode; action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-cream/95 px-4 py-3 backdrop-blur">
      {back && (
        <Link href={back} aria-label="Back" className="-ml-1 rounded-full p-1.5 text-xl leading-none hover:bg-muted">
          ←
        </Link>
      )}
      <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold">{title}</h1>
      {action}
    </header>
  );
}

export function Shell({ children, nav }: { children: ReactNode; nav?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-cream shadow-[0_0_0_1px_#EFE4D3]">
      <DemoBanner />
      <div className="flex flex-1 flex-col">{children}</div>
      {nav}
    </div>
  );
}

export function BottomNav({ groupId, active }: { groupId: string; active: "ranked" | "nominate" | "settings" }) {
  const items = [
    { key: "groups", href: "/groups", label: "Groups", icon: "▦" },
    { key: "ranked", href: `/groups/${groupId}`, label: "Ranked", icon: "★" },
    { key: "nominate", href: `/groups/${groupId}/nominate`, label: "Nominate", icon: "+" },
    { key: "settings", href: `/groups/${groupId}/settings`, label: "Group", icon: "☰" },
  ];
  return (
    <nav className="sticky bottom-0 grid grid-cols-4 border-t border-line bg-white" aria-label="Main">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.key === active ? "page" : undefined}
          className={`flex flex-col items-center gap-0.5 py-2 text-xs ${i.key === active ? "font-semibold text-tomato" : "text-smoke"}`}
        >
          <span className="text-lg leading-none" aria-hidden="true">
            {i.icon}
          </span>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function ScoreBadge({ score, size = "md" }: { score: number | null; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "h-14 min-w-14 text-2xl" : "h-10 min-w-10 text-base";
  if (score === null)
    return (
      <span className={`${cls} inline-flex items-center justify-center rounded-xl bg-muted px-2 font-display font-bold text-smoke`}>
        –
      </span>
    );
  return (
    <span className={`${cls} inline-flex items-center justify-center rounded-xl bg-popcorn px-2 font-display font-extrabold text-ink`}>
      {score.toFixed(1)}
    </span>
  );
}

export function Poster({ title, size = "sm" }: { title: Title; size?: "sm" | "lg" }) {
  const cls = size === "lg" ? "h-40 w-28 text-sm" : "h-16 w-11 text-[9px]";
  return (
    <div
      className={`${cls} flex shrink-0 items-end overflow-hidden rounded-lg border border-line-strong p-1 font-semibold leading-tight text-ink/70`}
      style={{ background: title.tint }}
      aria-hidden="true"
    >
      {size === "lg" ? title.title : ""}
    </div>
  );
}

export function MediaTag({ title }: { title: Title }) {
  const detail = title.mediaType === "movie" ? `${title.runtimeMin} min` : `${title.seasons} season${title.seasons === 1 ? "" : "s"}`;
  return (
    <span className="text-xs text-smoke">
      {title.mediaType === "movie" ? "Movie" : "TV"} · {title.year} · {detail}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  const styles = {
    primary: "bg-tomato text-white hover:bg-tomato-hover",
    secondary: "border border-line-strong bg-white text-ink hover:bg-muted",
    danger: "border border-tomato bg-white text-tomato hover:bg-tomato-tint hover:text-tomato-deep",
  }[variant];
  return (
    <button
      className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-tomato-tint px-3 py-2 text-sm text-tomato-deep">
      {message}
    </p>
  );
}

export function Loading() {
  return (
    <Shell>
      <div className="flex flex-1 items-center justify-center text-smoke">Loading…</div>
    </Shell>
  );
}
