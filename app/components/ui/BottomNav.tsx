"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScanBarcode, History, Sparkles, UserRound } from "lucide-react";

const NAV_ITEMS = [
  { href: "/scan", label: "Scan", icon: ScanBarcode },
  { href: "/history", label: "History", icon: History },
  { href: "/pricing", label: "Plans", icon: Sparkles },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="App navigation"
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t-[3px] border-ink px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
    >
      <ul className="max-w-lg mx-auto grid grid-cols-4 gap-1.5" role="list">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-2xl border-2 text-xs font-extrabold transition-colors ${
                  active
                    ? "bg-[#ecfdf5] border-ink text-[#047857] border-b-4"
                    : "bg-transparent border-transparent text-[#52525b] hover:bg-[#f5f2e8]"
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
