"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap, Menu, X } from "lucide-react";
import useAuth from "@/features/auth/hooks/useAuth";
import { homeForRole } from "@/lib/erp";

const LINKS = [
  ["/", "Home"],
  ["/school-locator", "Our schools"],
  ["/admissions", "Admissions"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

export default function MarketingNav() {
  const pathname = usePathname();
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const portal = user && profile ? homeForRole(profile.role) : null;

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0d0a09]/85 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2 text-white">
          <GraduationCap className="size-6 text-[#f65215]" />
          <span className="text-lg font-semibold">SchoolSaaS</span>
        </Link>
        <nav className="hidden items-center gap-6 md:flex">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={`text-sm transition-colors ${pathname === href ? "text-white" : "text-[#8a8b8c] hover:text-white"}`}>
              {label}
            </Link>
          ))}
          <Link href={portal || "/login"} className="rounded-lg bg-[#f65215] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            {portal ? "Go to portal" : "Login"}
          </Link>
        </nav>
        <button type="button" className="text-white md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open ? (
        <nav className="flex flex-col gap-1 border-t border-white/10 px-6 py-3 md:hidden">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="py-2 text-[#8a8b8c] hover:text-white">
              {label}
            </Link>
          ))}
          <Link href={portal || "/login"} className="mt-2 rounded-lg bg-[#f65215] px-4 py-2 text-center text-white">
            {portal ? "Go to portal" : "Login"}
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
