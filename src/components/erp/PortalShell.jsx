"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GraduationCap, LogOut, Menu, Moon, Sun, X, KeyRound } from "lucide-react";
import useAuth from "@/features/auth/hooks/useAuth";
import { useTheme } from "@/components/theme-provider";
import { ROLE_LABELS } from "@/lib/erp";
import { cn } from "@/lib/utils";

/**
 * nav: [{ section?: string, items: [{ href, label, icon, roles?, exact? }] }]
 */
export default function PortalShell({ title, nav, children, headerExtra }) {
  const { profile, school, signOut } = useAuth();
  const { toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const groups = nav
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(profile?.role)) }))
    .filter((g) => g.items.length);

  const isActive = (item) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-4">
        <div className="flex size-9 items-center justify-center bg-primary/15">
          <GraduationCap className="size-5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{school?.name || "SchoolSaaS"}</p>
          <p className="truncate text-xs text-muted-foreground">{title}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-4">
        {groups.map((g, gi) => (
          <div key={gi} className="space-y-0.5">
            {g.section ? <p className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">{g.section}</p> : null}
            {g.items.map((item) => {
              const active = isActive(item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 border-l-2 px-3 py-2 text-sm transition-colors",
                    active ? "border-primary bg-primary/10 text-foreground" : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  {Icon ? <Icon className={cn("size-4 shrink-0", active && "text-primary")} /> : null}
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-border p-2">
        <div className="px-3 py-2">
          <p className="truncate text-sm font-medium">{profile?.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">{ROLE_LABELS[profile?.role] || profile?.role}</p>
        </div>
        <Link
          href="/account"
          onClick={() => setMobileOpen(false)}
          className="flex w-full items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground"
        >
          <KeyRound className="size-4" /> My account
        </Link>
        <button type="button" onClick={handleSignOut} className="flex w-full items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground">
          <LogOut className="size-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border bg-sidebar lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-border bg-background">
            <button type="button" className="absolute top-4 right-3 p-1" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="size-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur">
          <div className="flex items-center gap-2">
            <button type="button" className="p-1.5 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="size-5" />
            </button>
            <span className="text-sm font-medium lg:hidden">{title}</span>
          </div>
          <div className="flex items-center gap-2">
            {headerExtra}
            <button type="button" onClick={toggleTheme} className="p-2 text-muted-foreground hover:text-foreground" aria-label="Toggle theme">
              <Sun className="hidden size-4 dark:block" />
              <Moon className="size-4 dark:hidden" />
            </button>
          </div>
        </header>
        <main className="flex-1 space-y-6 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
