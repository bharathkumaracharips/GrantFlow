"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletButton } from "@/components/WalletButton";
import { HARDHAT_CHAIN_ID } from "@/lib/contracts";

const NAV_ITEMS = [
  { href: "/projects", label: "Projects" },
  { href: "/rounds", label: "Funding Rounds" },
  { href: "/donate", label: "Donate" },
  { href: "/dashboard", label: "Dashboard" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-zinc-900"
          >
            <span className="w-7 h-7 rounded-md bg-[#0F3D3E] flex items-center justify-center text-white font-bold text-sm">
              G
            </span>
            <span>GrantFlow</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#F3F2EE] text-zinc-900 font-semibold"
                      : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F2EE] border border-zinc-200 text-[11px] font-mono text-zinc-600">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Chain {HARDHAT_CHAIN_ID}
          </span>
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
