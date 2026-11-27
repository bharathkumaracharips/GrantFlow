"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Coins, Copy, Check, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { HARDHAT_CHAIN_ID } from "@/lib/contracts";
import {
  fetchEthBalance,
  fetchTokenBalance,
  formatWad,
  mintTestTokens,
} from "@/lib/protocol";

function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function WalletButton() {
  const {
    account,
    chainId,
    roles,
    isAuthenticated,
    connecting,
    signingIn,
    connect,
    signIn,
    signOut,
    switchToHardhat,
  } = useAuth();
  const { notify } = useToast();

  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ethBalance, setEthBalance] = useState<bigint | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint | null>(null);
  const [minting, setMinting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const loadBalances = useCallback(async () => {
    if (!account || chainId !== HARDHAT_CHAIN_ID) return;
    try {
      const [eth, usdc] = await Promise.all([
        fetchEthBalance(account),
        fetchTokenBalance(account),
      ]);
      setEthBalance(eth);
      setUsdcBalance(usdc);
    } catch {
      // Ignore if local node is offline
    }
  }, [account, chainId]);

  useEffect(() => {
    loadBalances();
  }, [loadBalances]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  if (account && chainId !== null && chainId !== HARDHAT_CHAIN_ID) {
    return (
      <button
        onClick={switchToHardhat}
        className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold transition-colors"
      >
        Switch to Hardhat ({HARDHAT_CHAIN_ID})
      </button>
    );
  }

  if (!account) {
    return (
      <button
        onClick={connect}
        disabled={connecting}
        className="px-4 py-2 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] disabled:opacity-60 text-white text-sm font-medium transition-colors"
      >
        {connecting ? "Connecting..." : "Connect Wallet"}
      </button>
    );
  }

  const isPrivileged = Boolean(
    roles?.isAdmin || roles?.isReviewer || roles?.isRoundOperator
  );

  const handleCopy = async () => {
    await navigator.clipboard.writeText(account);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleMint = async () => {
    setMinting(true);
    try {
      await mintTestTokens("1000");
      await loadBalances();
      notify("success", "Minted 1,000 Test USDC", `Credited to ${shortenAddress(account)}`);
    } catch (err) {
      notify("error", "Mint failed", err instanceof Error ? err.message : undefined);
    } finally {
      setMinting(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          loadBalances();
        }}
        className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3F2EE] border border-zinc-200 text-zinc-900 text-xs font-medium transition-colors shadow-sm"
      >
        <span
          className={`w-2 h-2 rounded-full ${
            isAuthenticated ? "bg-emerald-600" : "bg-amber-500"
          }`}
        />
        <span className="font-mono font-semibold text-zinc-800">
          {shortenAddress(account)}
        </span>
        {usdcBalance !== null && (
          <span className="hidden sm:inline text-zinc-500 font-mono tabular-nums border-l border-zinc-200 pl-2">
            {formatWad(usdcBalance)} USDC
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white border border-zinc-200 shadow-xl p-4 space-y-3 z-50">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                Connected Wallet
              </div>
              <div className="font-mono text-xs font-semibold text-zinc-900 mt-0.5">
                {shortenAddress(account)}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="p-1.5 rounded-md bg-[#F3F2EE] hover:bg-zinc-200 text-zinc-600"
              title="Copy address"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-500">On-Chain Role</span>
            <span
              className={`px-2 py-0.5 rounded-full font-medium border ${
                isPrivileged
                  ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                  : "bg-[#F3F2EE] text-zinc-700 border-zinc-200"
              }`}
            >
              {roles?.labels.join(" · ") || "Member"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200/80 text-xs">
            <div>
              <div className="text-zinc-400">ETH</div>
              <div className="font-mono font-semibold text-zinc-900 tabular-nums mt-0.5">
                {ethBalance !== null ? formatWad(ethBalance) : "—"}
              </div>
            </div>
            <div>
              <div className="text-zinc-400">Test USDC</div>
              <div className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                {usdcBalance !== null ? formatWad(usdcBalance) : "—"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleMint}
            disabled={minting}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200/80 border border-zinc-200 text-zinc-800 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <Coins className="w-3.5 h-3.5 text-emerald-700" />
            {minting ? "Minting..." : "+ Mint 1,000 Test USDC"}
          </button>

          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                signOut();
                setOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white hover:bg-rose-50 border border-zinc-200 hover:border-rose-200 text-zinc-700 hover:text-rose-700 text-xs font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await signIn();
                notify("success", "Wallet Authenticated", shortenAddress(account));
              }}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {signingIn ? "Signing..." : "Sign In with MetaMask"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
