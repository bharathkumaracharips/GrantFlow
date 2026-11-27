"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { keccak256, toHex } from "viem";
import { useAuth } from "@/components/AuthProvider";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import { PROTOCOL_ADDRESSES } from "@/lib/contracts";
import { getProjectMetadata } from "@/lib/metadata";
import {
  donateOnChain,
  fetchOnChainProjects,
  fetchOnChainRounds,
  fetchProjectRoundStats,
  fetchTokenBalance,
  formatWad,
  mintTestTokens,
  OnChainProject,
  OnChainRound,
  ProjectRoundStats,
} from "@/lib/protocol";

const PRESET_AMOUNTS = ["10", "25", "50", "100"];

export default function DonatePage() {
  const { account, isAuthenticated, signIn, connect } = useAuth();
  const { notify } = useToast();

  const [projects, setProjects] = useState<OnChainProject[]>([]);
  const [rounds, setRounds] = useState<OnChainRound[]>([]);
  const [selectedRound, setSelectedRound] = useState<string>("");
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [donationAmount, setDonationAmount] = useState<string>("10");
  const [usdcBalance, setUsdcBalance] = useState<bigint | null>(null);
  const [stats, setStats] = useState<ProjectRoundStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const refreshBalance = useCallback(async () => {
    if (!account) {
      setUsdcBalance(null);
      return;
    }
    try {
      const bal = await fetchTokenBalance(account);
      setUsdcBalance(bal);
    } catch {
      // Ignore balance probe errors
    }
  }, [account]);

  const refreshStats = useCallback(async (rId: string, pId: string) => {
    if (!rId || !pId) {
      setStats(null);
      return;
    }
    try {
      const s = await fetchProjectRoundStats(BigInt(rId), BigInt(pId));
      setStats(s);
    } catch {
      setStats(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [projList, roundList] = await Promise.all([
          fetchOnChainProjects(),
          fetchOnChainRounds(),
        ]);
        if (cancelled) return;
        setProjects(projList);
        setRounds(roundList);
        const rId = roundList[0]?.id.toString() ?? "";
        const pId = projList[0]?.id.toString() ?? "";
        if (rId) setSelectedRound(rId);
        if (pId) setSelectedProject(pId);
        await Promise.all([refreshBalance(), refreshStats(rId, pId)]);
      } catch (err) {
        if (!cancelled) {
          notify(
            "error",
            "Failed to load on-chain data",
            err instanceof Error ? err.message : undefined
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [notify, refreshBalance, refreshStats]);

  useEffect(() => {
    refreshBalance();
  }, [refreshBalance]);

  useEffect(() => {
    refreshStats(selectedRound, selectedProject);
  }, [selectedRound, selectedProject, refreshStats]);

  const handleDonate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRound || !selectedProject) return;
    setSubmitting(true);
    try {
      const sender = account ?? "anonymous";
      const nullifier = keccak256(
        toHex(`donor-${sender}-round-${selectedRound}`)
      );
      const hash = await donateOnChain(
        BigInt(selectedRound),
        BigInt(selectedProject),
        donationAmount,
        nullifier
      );
      notify(
        "success",
        `Donated ${donationAmount} USDC`,
        `Tx: ${hash.slice(0, 14)}...`
      );
      await Promise.all([
        refreshBalance(),
        refreshStats(selectedRound, selectedProject),
      ]);
    } catch (err) {
      notify(
        "error",
        "Donation failed",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  const amountNum = parseFloat(donationAmount) || 0;
  const activeRoundObj = rounds.find((r) => r.id.toString() === selectedRound);

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-zinc-200">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
          Contribute & Match
        </h1>
        <p className="text-sm text-zinc-600 mt-1">
          Approve Test USDC and submit a Sybil-resistant donation to DonationVault.
        </p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6 items-start">
        {/* Left: Checkout Form */}
        <form
          onSubmit={handleDonate}
          className="lg:col-span-3 p-6 sm:p-8 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-6"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Funding Round
            </label>
            <select
              value={selectedRound}
              onChange={(e) => setSelectedRound(e.target.value)}
              disabled={loading || rounds.length === 0}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:border-[#0F3D3E]"
            >
              {rounds.length === 0 ? (
                <option value="">No rounds deployed on-chain</option>
              ) : (
                rounds.map((r) => (
                  <option key={r.id.toString()} value={r.id.toString()}>
                    Round #{r.id.toString()} — {r.title}
                  </option>
                ))
              )}
            </select>
            {activeRoundObj && (
              <div className="text-xs text-zinc-500">
                Allowed range: {formatWad(activeRoundObj.minDonation)} –{" "}
                {formatWad(activeRoundObj.maxDonation)} USDC
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Project
            </label>
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              disabled={loading || projects.length === 0}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:border-[#0F3D3E]"
            >
              {projects.length === 0 ? (
                <option value="">No projects registered on-chain</option>
              ) : (
                projects.map((p) => {
                  const profile = getProjectMetadata(p.metadataCid, p.id);
                  return (
                    <option key={p.id.toString()} value={p.id.toString()}>
                      #{p.id.toString()} — {profile ? profile.title : p.metadataCid.slice(0, 18) + "..."}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-700">
                Amount (USDC)
              </label>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-zinc-500 font-mono tabular-nums">
                  Balance:{" "}
                  {usdcBalance !== null ? `${formatWad(usdcBalance)} USDC` : "—"}
                </span>
                {account && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await mintTestTokens("1000");
                        await refreshBalance();
                        notify("success", "Minted 1,000 Test USDC");
                      } catch (err) {
                        notify(
                          "error",
                          "Mint failed",
                          err instanceof Error ? err.message : undefined
                        );
                      }
                    }}
                    className="text-[#0F3D3E] font-semibold hover:underline"
                  >
                    + Mint 1,000
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              {PRESET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setDonationAmount(amt)}
                  className={`flex-1 py-2 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                    donationAmount === amt
                      ? "bg-[#0F3D3E] text-white border-[#0F3D3E]"
                      : "bg-[#F8F7F4] text-zinc-700 border-zinc-200 hover:bg-zinc-200/70"
                  }`}
                >
                  {amt} USDC
                </button>
              ))}
            </div>

            <div className="relative">
              <input
                type="number"
                value={donationAmount}
                onChange={(e) => setDonationAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-base tabular-nums focus:outline-none focus:border-[#0F3D3E]"
                placeholder="0.00"
                min="0.01"
                step="any"
              />
              <span className="absolute right-3.5 top-3 text-xs text-zinc-400 font-mono">
                USDC
              </span>
            </div>
          </div>

          {!account ? (
            <button
              type="button"
              onClick={connect}
              className="w-full py-3 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] font-semibold text-white text-sm"
            >
              Connect MetaMask to Donate
            </button>
          ) : !isAuthenticated ? (
            <button
              type="button"
              onClick={signIn}
              className="w-full py-3 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] font-semibold text-white text-sm"
            >
              Sign In with Wallet to Donate
            </button>
          ) : (
            <button
              type="submit"
              disabled={
                submitting ||
                !selectedRound ||
                !selectedProject ||
                amountNum <= 0 ||
                (stats !== null && !stats.enrolled)
              }
              className="w-full py-3 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] disabled:opacity-50 font-semibold text-white text-sm transition-colors"
            >
              {submitting
                ? "Confirming Approve + Donate..."
                : stats && !stats.enrolled
                ? "Enroll Project in Round First"
                : `Approve & Donate ${amountNum} USDC`}
            </button>
          )}
        </form>

        {/* Right: Impact Receipt */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900">
              Contribution Receipt
            </h2>
            {stats && (
              <StatusBadge tone={stats.enrolled ? "emerald" : "amber"}>
                {stats.enrolled ? "Enrolled" : "Not Enrolled"}
              </StatusBadge>
            )}
          </div>

          <div className="space-y-3 text-xs border-t border-zinc-100 pt-4">
            <div className="flex justify-between">
              <span className="text-zinc-500">Current Direct Raised</span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {stats ? `${formatWad(stats.donationTotal)} USDC` : "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Current Unique Donors</span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {stats ? stats.donorCount.toString() : "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Round Matching Pool</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {activeRoundObj
                  ? `${formatWad(activeRoundObj.matchingPoolBalance)} USDC`
                  : "—"}
              </span>
            </div>
            <div className="pt-3 border-t border-zinc-100 flex justify-between text-sm">
              <span className="font-semibold text-zinc-900">
                Your Contribution
              </span>
              <span className="font-mono font-bold text-zinc-900 tabular-nums">
                {amountNum.toFixed(2)} USDC
              </span>
            </div>
            {stats && amountNum > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-zinc-500">Est. QF Demand Boost</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  +{(2 * Math.sqrt(Number(stats.donationTotal) / 1e18) * Math.sqrt(amountNum)).toFixed(2)} USDC
                </span>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-lg bg-[#F8F7F4] border border-zinc-200/80 text-[11px] text-zinc-600 space-y-1">
            <div className="font-semibold text-zinc-800">
              Two-Step Settlement
            </div>
            <p>
              1. Approve <span className="font-mono">{PROTOCOL_ADDRESSES.testToken.slice(0, 8)}...</span> for DonationManager.
            </p>
            <p>
              2. Escrow funds in DonationVault with your unique nullifier.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
