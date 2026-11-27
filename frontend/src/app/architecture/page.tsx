import Link from "next/link";
import { SequenceDiagram } from "@/components/SequenceDiagram";
import { TechnicalFlowchart } from "@/components/TechnicalFlowchart";
import { StatusBadge } from "@/components/ui/StatusBadge";

const INVARIANTS = [
  {
    title: "Matching Fund Conservation",
    formula: "Σ Allocated Matching ≤ MatchingVault.balance",
    detail: "No round can disburse more matching capital than sponsors deposited.",
  },
  {
    title: "Direct Donation Conservation",
    formula: "Σ Disbursed Donations ≤ DonationVault.balanceForRound",
    detail: "Direct contributions are escrowed per-round and per-project.",
  },
  {
    title: "Sybil Nullifier Aggregation",
    formula: "RawScore(P) = ( Σ_N √(Σ c_{N,P}) )²",
    detail: "Splitting donations across wallets under one identity nullifier yields zero QF gain.",
  },
  {
    title: "Deterministic Reproducibility",
    formula: "Rust WAD QF === EVM FixedPointMath",
    detail: "18-decimal fixed-point arithmetic and Babylonian √ produce identical Merkle roots.",
  },
  {
    title: "No Double Payout Claims",
    formula: "claimed[roundId][projectId] == false",
    detail: "DistributionManager marks each project claimed atomically before token transfer.",
  },
  {
    title: "Optimistic Challenge Window",
    formula: "block.timestamp ≥ challengeDeadline",
    detail: "Published Merkle roots cannot be finalized or claimed during active dispute periods.",
  },
];

export default function ArchitecturePage() {
  return (
    <div className="space-y-10">
      {/* Header & Goal / Motto */}
      <section className="bg-white border border-zinc-200 rounded-2xl p-8 sm:p-10 shadow-sm space-y-6">
        <div className="space-y-3 max-w-3xl">
          <StatusBadge tone="indigo">Protocol Documentation</StatusBadge>
          <h1 className="font-serif text-3xl sm:text-5xl text-zinc-900 leading-tight">
            Protocol Architecture &amp; Working Flow
          </h1>
          <p className="text-base text-zinc-600 leading-relaxed">
            GrantFlow is an enterprise-grade, round-based, Sybil-resistant Quadratic Funding protocol combining EVM custody vaults, deterministic Rust QF computation, and optimistic Merkle settlement.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-4 pt-2">
          <div className="p-5 rounded-xl bg-[#F8F7F4] border border-zinc-200 space-y-1.5">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500">
              Our Motto
            </div>
            <p className="text-sm font-semibold text-zinc-900">
              &ldquo;Capital allocation should reflect community breadth, not concentrated wealth.&rdquo;
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#F8F7F4] border border-zinc-200 space-y-1.5">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500">
              Core Goal
            </div>
            <p className="text-sm text-zinc-700">
              Give public-goods ecosystems a verifiable, gas-efficient, dispute-protected pipeline from donor contribution to project disbursement.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          {[
            { href: "#flowchart", label: "A-to-Z Flowchart" },
            { href: "#sequence", label: "Sequence Diagram" },
            { href: "#invariants", label: "Protocol Invariants" },
            { href: "#stack", label: "System Layers" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3 py-1.5 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </div>
      </section>

      {/* A-to-Z Technical Flowchart Tour */}
      <div id="flowchart" className="scroll-mt-20">
        <TechnicalFlowchart />
      </div>

      {/* Interactive Animated Sequence Diagram */}
      <div id="sequence" className="scroll-mt-20">
        <SequenceDiagram />
      </div>

      {/* Critical Protocol Invariants */}
      <section id="invariants" className="space-y-4 scroll-mt-20">
        <div>
          <h2 className="text-xl font-bold text-zinc-900">
            Critical Protocol Invariants
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Security guarantees enforced across smart contracts and the Rust matching engine.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {INVARIANTS.map((inv) => (
            <div
              key={inv.title}
              className="p-5 rounded-xl bg-white border border-zinc-200 shadow-sm space-y-2"
            >
              <h3 className="text-sm font-bold text-zinc-900">{inv.title}</h3>
              <div className="font-mono text-[11px] text-[#0F3D3E] bg-[#F8F7F4] px-2.5 py-1.5 rounded border border-zinc-200/80">
                {inv.formula}
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                {inv.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Monorepo System Layers */}
      <section id="stack" className="grid md:grid-cols-3 gap-5 scroll-mt-20">
        <div className="p-6 rounded-xl bg-white border border-zinc-200 shadow-sm space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Layer 1 — On-Chain (Solidity 0.8.24)
          </div>
          <h3 className="font-bold text-zinc-900">14 Hardhat 3 Contracts</h3>
          <p className="text-xs text-zinc-600 leading-relaxed">
            <code>ProjectRegistry</code>, <code>FundingRoundManager</code>,{" "}
            <code>DonationManager</code>, <code>DonationVault</code>,{" "}
            <code>MatchingPool</code>, <code>MatchingVault</code>,{" "}
            <code>MatchingResultManager</code>, <code>DistributionManager</code>, and governance modules.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-white border border-zinc-200 shadow-sm space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Layer 2 — Off-Chain (Rust)
          </div>
          <h3 className="font-bold text-zinc-900">Matching Engine &amp; Indexer</h3>
          <p className="text-xs text-zinc-600 leading-relaxed">
            <code>matching-engine</code> evaluates 18-decimal WAD quadratic funding and binary Merkle trees; <code>api</code> (Axum) exposes calculation &amp; config endpoints; <code>indexer</code> ingests chain events.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-white border border-zinc-200 shadow-sm space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Layer 3 — Client (Next.js 16 + Viem)
          </div>
          <h3 className="font-bold text-zinc-900">Role-Gated Civic UI</h3>
          <p className="text-xs text-zinc-600 leading-relaxed">
            MetaMask signature login, live on-chain role detection (Admin, Reviewer, Operator, Member), project directory, round lifecycle controls, checkout, and payout claims.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm">
        <div>
          <div className="text-sm font-bold text-zinc-900">
            Ready to test the protocol live?
          </div>
          <div className="text-xs text-zinc-500">
            Register a project, create a funding round, donate Test USDC, and settle via Merkle proof.
          </div>
        </div>
        <div className="flex gap-3">
          <Link
            href="/projects"
            className="px-4 py-2 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-xs font-semibold"
          >
            Go to Projects
          </Link>
          <Link
            href="/contact"
            className="px-4 py-2 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-xs font-semibold"
          >
            Feedback &amp; Contact
          </Link>
        </div>
      </div>
    </div>
  );
}
