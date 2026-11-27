"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";

interface SequenceStep {
  id: number;
  from: number;
  to: number;
  label: string;
  call: string;
  contract: string;
  summary: string;
  invariant: string;
}

const ACTORS = [
  { id: 0, name: "Users & Sponsors", sub: "Owner · Donor · Sponsor" },
  { id: 1, name: "Core Managers", sub: "Registry · Round · Donation" },
  { id: 2, name: "Escrow Vaults", sub: "Donation · Matching" },
  { id: 3, name: "Rust QF Engine", sub: "Indexer · matching-engine" },
  { id: 4, name: "Settlement", sub: "ResultMgr · Distribution" },
];

const STEPS: SequenceStep[] = [
  {
    id: 1,
    from: 0,
    to: 1,
    label: "1. registerProject() → approve()",
    call: "registerProject(payout, cid) → setProjectStatus(id, Approved)",
    contract: "ProjectRegistry.sol",
    summary:
      "A project owner registers a profile with a payout address and IPFS metadata CID. An Admin or Reviewer approves it for round eligibility.",
    invariant: "Only Approved projects can enroll in a funding round.",
  },
  {
    id: 2,
    from: 0,
    to: 1,
    label: "2. createRound() → enrollProject()",
    call: "createRound(...) → enrollProject(roundId, projectId)",
    contract: "FundingRoundManager.sol",
    summary:
      "A Round Operator configures registration/donation windows, min/max bounds, and matching cap; approved projects enroll during registration.",
    invariant: "regStart < regEnd <= roundStart < roundEnd enforced on-chain.",
  },
  {
    id: 3,
    from: 0,
    to: 2,
    label: "3. depositMatchingFunds()",
    call: "depositMatchingFunds(roundId, amount)",
    contract: "MatchingPool.sol → MatchingVault.sol",
    summary:
      "Sponsors deposit ERC-20 matching capital into MatchingPool, which pulls tokens and escrows them per-round inside MatchingVault.",
    invariant: "Sum of allocated matching ≤ MatchingVault.getBalance(roundId).",
  },
  {
    id: 4,
    from: 0,
    to: 1,
    label: "4. donate(amount, nullifier)",
    call: "donate(roundId, projectId, amount, nullifier, proof)",
    contract: "DonationManager.sol",
    summary:
      "Donors approve Test USDC and submit contributions with a unique identity nullifier during the active donation window.",
    invariant: "Each human nullifier aggregates under one √c term.",
  },
  {
    id: 5,
    from: 1,
    to: 2,
    label: "5. deposit() → escrow tokens",
    call: "deposit(roundId, projectId, token, amount)",
    contract: "DonationVault.sol",
    summary:
      "DonationManager forwards donor tokens into DonationVault, isolating per-round and per-project direct balances until settlement.",
    invariant: "Sum of direct payouts ≤ DonationVault.balanceForRound.",
  },
  {
    id: 6,
    from: 2,
    to: 3,
    label: "6. index events & compute QF tree",
    call: "POST /api/matching/calculate (18-dec WAD + Babylonian √)",
    contract: "matching-engine/src/qf.rs",
    summary:
      "After roundEndTime, the Rust engine ingests canonical donations, aggregates by nullifier, computes QF allocations, and builds a Merkle tree.",
    invariant: "Bit-for-bit deterministic output across Rust & EVM math.",
  },
  {
    id: 7,
    from: 3,
    to: 4,
    label: "7. submitMatchingResult() → finalize()",
    call: "submitMatchingResult(roundId, root, snapshot) → finalizeResult()",
    contract: "MatchingResultManager.sol",
    summary:
      "A publisher commits the Merkle root with an ETH bond. Challengers may dispute before challengeDeadline; otherwise anyone finalizes.",
    invariant: "Payouts remain locked until the challenge window elapses.",
  },
  {
    id: 8,
    from: 4,
    to: 0,
    label: "8. claimPayout(merkleProof)",
    call: "claimPayout(roundId, projectId, payout, direct, match, proof)",
    contract: "DistributionManager.sol",
    summary:
      "The project submits its Merkle proof. DistributionManager verifies leaf == root and releases both direct and matching funds to payoutAddress.",
    invariant: "Each (roundId, projectId) pair can be claimed at most once.",
  },
];

// SVG geometry constants
const SVG_W = 920;
const HEADER_H = 56;
const ROW_H = 54;
const TOP_PAD = 14;
const LIFELINE_TOP = TOP_PAD + HEADER_H;
const LIFELINE_BOTTOM = LIFELINE_TOP + STEPS.length * ROW_H + 18;
const SVG_H = LIFELINE_BOTTOM + 24;
const COL_XS = [92, 276, 460, 644, 828];

export function SequenceDiagram() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STEPS.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [playing]);

  const activeStep = STEPS[activeIdx];
  const minActor = Math.min(activeStep.from, activeStep.to);
  const maxActor = Math.max(activeStep.from, activeStep.to);
  const leftToRight = activeStep.to > activeStep.from;

  return (
    <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Interactive Sequence Diagram
          </div>
          <h2 className="text-lg font-bold text-zinc-900 mt-0.5">
            End-to-End Protocol Execution
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setActiveIdx((prev) => (prev - 1 + STEPS.length) % STEPS.length);
            }}
            className="p-2 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-zinc-700"
            aria-label="Previous step"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-xs font-semibold"
          >
            {playing ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Play
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setActiveIdx((prev) => (prev + 1) % STEPS.length);
            }}
            className="p-2 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-zinc-700"
            aria-label="Next step"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveIdx(0);
              setPlaying(true);
            }}
            className="p-2 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-600"
            aria-label="Restart"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* True SVG Sequence Diagram */}
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full min-w-[740px] h-auto select-none"
          role="img"
          aria-label="GrantFlow protocol sequence diagram"
        >
          <defs>
            <marker
              id="arrow-active"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0F3D3E" />
            </marker>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#A1A1AA" />
            </marker>
          </defs>

          {/* Vertical Dashed Lifelines */}
          {ACTORS.map((actor, idx) => {
            const x = COL_XS[idx];
            const isParticipant =
              actor.id === activeStep.from || actor.id === activeStep.to;
            return (
              <g key={actor.id}>
                <line
                  x1={x}
                  y1={LIFELINE_TOP}
                  x2={x}
                  y2={LIFELINE_BOTTOM}
                  stroke={isParticipant ? "#0F3D3E" : "#D4D4D8"}
                  strokeWidth={isParticipant ? 1.75 : 1.25}
                  strokeDasharray="5 5"
                />
                {/* Actor Header Box */}
                <rect
                  x={x - 76}
                  y={TOP_PAD}
                  width={152}
                  height={HEADER_H}
                  rx={10}
                  fill={isParticipant ? "#ECFDF5" : "#F8F7F4"}
                  stroke={isParticipant ? "#0F3D3E" : "#E4E4E7"}
                  strokeWidth={isParticipant ? 1.75 : 1}
                />
                <text
                  x={x}
                  y={TOP_PAD + 24}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="#18181B"
                >
                  {actor.name}
                </text>
                <text
                  x={x}
                  y={TOP_PAD + 41}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#71717A"
                >
                  {actor.sub}
                </text>
                {/* Bottom Lifeline Cap */}
                <rect
                  x={x - 28}
                  y={LIFELINE_BOTTOM}
                  width={56}
                  height={10}
                  rx={4}
                  fill={isParticipant ? "#0F3D3E" : "#E4E4E7"}
                />
              </g>
            );
          })}

          {/* Message Rows */}
          {STEPS.map((step, idx) => {
            const isCurrent = idx === activeIdx;
            const y = LIFELINE_TOP + 34 + idx * ROW_H;
            const x1 = COL_XS[step.from];
            const x2 = COL_XS[step.to];
            const dir = x2 > x1 ? 1 : -1;
            const lineStart = x1 + dir * 7;
            const lineEnd = x2 - dir * 8;
            const midX = (x1 + x2) / 2;
            const labelW = Math.min(Math.abs(x2 - x1) - 24, 240);

            return (
              <g
                key={step.id}
                onClick={() => {
                  setPlaying(false);
                  setActiveIdx(idx);
                }}
                className="cursor-pointer"
              >
                {/* Subtle row highlight */}
                {isCurrent && (
                  <rect
                    x={10}
                    y={y - 24}
                    width={SVG_W - 20}
                    height={ROW_H - 6}
                    rx={8}
                    fill="#F8F7F4"
                    stroke="#E4E4E7"
                  />
                )}

                {/* Activation bars on sender & receiver lifelines */}
                <rect
                  x={x1 - 5}
                  y={y - 12}
                  width={10}
                  height={24}
                  rx={3}
                  fill={isCurrent ? "#0F3D3E" : "#E4E4E7"}
                />
                <rect
                  x={x2 - 5}
                  y={y - 12}
                  width={10}
                  height={24}
                  rx={3}
                  fill={isCurrent ? "#059669" : "#E4E4E7"}
                />

                {/* Connector Line + Arrowhead */}
                <line
                  x1={lineStart}
                  y1={y}
                  x2={lineEnd}
                  y2={y}
                  stroke={isCurrent ? "#0F3D3E" : "#A1A1AA"}
                  strokeWidth={isCurrent ? 2.25 : 1.25}
                  markerEnd={
                    isCurrent ? "url(#arrow-active)" : "url(#arrow-muted)"
                  }
                />

                {/* Animated Traveling Signal Packet */}
                {isCurrent && (
                  <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5">
                    <animateMotion
                      dur="1.6s"
                      repeatCount="indefinite"
                      path={`M ${lineStart} ${y} L ${lineEnd} ${y}`}
                    />
                  </circle>
                )}

                {/* Step Label Pill */}
                <rect
                  x={midX - labelW / 2}
                  y={y - 20}
                  width={labelW}
                  height={17}
                  rx={8}
                  fill="#FFFFFF"
                  stroke={isCurrent ? "#0F3D3E" : "#E4E4E7"}
                  strokeWidth={isCurrent ? 1.25 : 1}
                />
                <text
                  x={midX}
                  y={y - 8.5}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight={isCurrent ? "700" : "500"}
                  fill={isCurrent ? "#0F3D3E" : "#52525B"}
                >
                  {step.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Active Step Inspector */}
      <div className="p-5 rounded-xl bg-[#F8F7F4] border border-zinc-200 grid md:grid-cols-3 gap-5">
        <div className="md:col-span-2 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#0F3D3E] text-white text-[11px] font-semibold">
              Step {activeStep.id} / {STEPS.length}
            </span>
            <span className="text-xs font-mono font-semibold text-zinc-800">
              {activeStep.contract}
            </span>
            <span className="text-[11px] text-zinc-500">
              ({ACTORS[minActor].name} {leftToRight ? "→" : "←"}{" "}
              {ACTORS[maxActor].name})
            </span>
          </div>
          <div className="font-mono text-xs text-[#0F3D3E] bg-white px-3 py-2 rounded-lg border border-zinc-200">
            {activeStep.call}
          </div>
          <p className="text-xs text-zinc-700 leading-relaxed">
            {activeStep.summary}
          </p>
        </div>

        <div className="p-4 rounded-lg bg-white border border-zinc-200 space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-700">
            Enforced Invariant
          </div>
          <p className="text-xs text-zinc-700 leading-relaxed">
            {activeStep.invariant}
          </p>
        </div>
      </div>
    </div>
  );
}
