"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Users, Layers, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  fetchOnChainProjects,
  fetchOnChainRounds,
  formatWad,
  OnChainRound,
} from "@/lib/protocol";

export default function Home() {
  const [projectCount, setProjectCount] = useState<number>(0);
  const [roundCount, setRoundCount] = useState<number>(0);
  const [totalMatchingPool, setTotalMatchingPool] = useState<bigint>(BigInt(0));
  const [activeRound, setActiveRound] = useState<OnChainRound | null>(null);

  // Interactive QF explainer state
  const [simDonors, setSimDonors] = useState<number>(10);
  const [simTotalUsdc, setSimTotalUsdc] = useState<number>(100);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [projects, rounds] = await Promise.all([
          fetchOnChainProjects(),
          fetchOnChainRounds(),
        ]);
        if (cancelled) return;
        setProjectCount(projects.length);
        setRoundCount(rounds.length);
        const poolSum = rounds.reduce(
          (acc, r) => acc + r.matchingPoolBalance,
          BigInt(0)
        );
        setTotalMatchingPool(poolSum);
        const active = rounds.find((r) => r.state === 2) ?? rounds[0] ?? null;
        setActiveRound(active);
      } catch {
        // Keep zero-state when local node is offline
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const perDonor = simTotalUsdc / simDonors;
  const qfRawScore = Math.pow(simDonors * Math.sqrt(perDonor), 2);
  const qfDemand = Math.max(0, qfRawScore - simTotalUsdc);

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="bg-white border border-zinc-200 rounded-2xl p-8 sm:p-12 shadow-sm">
        <div className="max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge tone={activeRound ? "emerald" : "neutral"}>
              {activeRound
                ? `Round #${activeRound.id.toString()} Live`
                : "Local Protocol Ready"}
            </StatusBadge>
            {activeRound && (
              <span className="text-xs font-mono text-zinc-500">
                {formatWad(activeRound.matchingPoolBalance)} USDC Matching Pool
              </span>
            )}
          </div>

          <h1 className="font-serif text-4xl sm:text-6xl font-normal tracking-tight text-zinc-900 leading-[1.08]">
            Civic funding amplified by community breadth, not whale capital.
          </h1>

          <p className="text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
            GrantFlow is a round-based Quadratic Funding protocol. Every verified donor&apos;s contribution adds a square-root term to the matching formula, rewarding grassroots consensus and settling payouts via optimistic Merkle proofs.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/donate"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold transition-colors"
            >
              Contribute to a Project
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/projects"
              className="px-5 py-2.5 rounded-lg bg-white hover:bg-[#F3F2EE] text-zinc-800 border border-zinc-200 text-sm font-semibold transition-colors"
            >
              Explore & Register Projects
            </Link>
          </div>
        </div>
      </section>

      {/* Protocol KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Matching Pool",
            value: `${formatWad(totalMatchingPool)} USDC`,
            sub: "Custodied in MatchingVault",
          },
          {
            label: "Funding Rounds",
            value: String(roundCount),
            sub: "FundingRoundManager",
          },
          {
            label: "Registered Projects",
            value: String(projectCount),
            sub: "ProjectRegistry",
          },
          {
            label: "Active Round",
            value: activeRound ? `#${activeRound.id.toString()}` : "None",
            sub: activeRound ? activeRound.title : "Create a round in Rounds",
          },
        ].map((metric, idx) => (
          <div
            key={idx}
            className="p-5 rounded-xl bg-white border border-zinc-200 shadow-sm"
          >
            <div className="text-xs font-medium text-zinc-500">
              {metric.label}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1.5">
              {metric.value}
            </div>
            <div className="text-xs text-zinc-500 mt-1 truncate">
              {metric.sub}
            </div>
          </div>
        ))}
      </section>

      {/* Interactive QF Explainer */}
      <section className="grid lg:grid-cols-5 gap-6 bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="lg:col-span-3 space-y-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Interactive Formula
            </div>
            <h2 className="text-xl font-bold text-zinc-900 mt-1">
              See how Quadratic Funding rewards unique donors
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Adjust the number of donors splitting the same total contribution to see how matching demand scales.
            </p>
          </div>

          <div className="space-y-4 pt-2">
            <div>
              <div className="flex justify-between text-xs font-medium text-zinc-700 mb-1.5">
                <span>Unique Verified Donors</span>
                <span className="font-mono tabular-nums font-semibold">
                  {simDonors} donors
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={50}
                value={simDonors}
                onChange={(e) => setSimDonors(Number(e.target.value))}
                className="w-full accent-[#0F3D3E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-zinc-700 mb-1.5">
                <span>Total Direct Contributions</span>
                <span className="font-mono tabular-nums font-semibold">
                  {simTotalUsdc} USDC ({perDonor.toFixed(2)} USDC / donor)
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={1000}
                step={10}
                value={simTotalUsdc}
                onChange={(e) => setSimTotalUsdc(Number(e.target.value))}
                className="w-full accent-[#0F3D3E]"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-[#F8F7F4] border border-zinc-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Calculated Impact
            </div>
            <div className="flex justify-between items-baseline text-sm">
              <span className="text-zinc-600">Direct Raised</span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {simTotalUsdc.toFixed(2)} USDC
              </span>
            </div>
            <div className="flex justify-between items-baseline text-sm">
              <span className="text-zinc-600">QF Raw Score</span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {qfRawScore.toFixed(0)}
              </span>
            </div>
            <div className="pt-3 border-t border-zinc-200 flex justify-between items-baseline">
              <span className="text-sm font-semibold text-zinc-900">
                Matching Demand
              </span>
              <span className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                +{qfDemand.toFixed(0)} USDC
              </span>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500">
            1 donor giving {simTotalUsdc} USDC produces 0 matching demand; {simDonors} donors splitting {simTotalUsdc} USDC produce {qfDemand.toFixed(0)} USDC in matching demand.
          </p>
        </div>
      </section>

      {/* Protocol Pillars */}
      <section className="grid md:grid-cols-3 gap-5">
        {[
          {
            icon: ShieldCheck,
            title: "Sybil-Resistant Nullifiers",
            body: "Each contributor attaches a cryptographic identity nullifier so splitting capital across wallets cannot game matching.",
          },
          {
            icon: Users,
            title: "Role-Gated Governance",
            body: "On-chain separation between Project Owners, Reviewers, Round Operators, and Matching Pool Sponsors.",
          },
          {
            icon: Layers,
            title: "Optimistic Merkle Settlement",
            body: "Deterministic Rust QF calculations are committed on-chain with a challenge window before DistributionManager releases funds.",
          },
        ].map((item, i) => {
          const Icon = item.icon;
          return (
            <div
              key={i}
              className="p-6 rounded-xl bg-white border border-zinc-200 shadow-sm space-y-2.5"
            >
              <div className="w-9 h-9 rounded-lg bg-[#F3F2EE] border border-zinc-200 flex items-center justify-center text-[#0F3D3E]">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-zinc-900 text-sm">
                {item.title}
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">{item.body}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
