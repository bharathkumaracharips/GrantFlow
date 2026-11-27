"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import { PROTOCOL_ADDRESSES } from "@/lib/contracts";
import {
  advanceTimeToRoundStart,
  createRoundOnChain,
  depositMatchingFundsOnChain,
  enrollProjectOnChain,
  fetchOnChainProjects,
  fetchOnChainRounds,
  formatWad,
  OnChainProject,
  OnChainRound,
  setRoundStateOnChain,
} from "@/lib/protocol";

const ROUND_STATES: Record<
  number,
  { label: string; tone: "neutral" | "amber" | "emerald" | "indigo" | "rose" }
> = {
  0: { label: "Draft", tone: "neutral" },
  1: { label: "Registration", tone: "indigo" },
  2: { label: "Active", tone: "emerald" },
  3: { label: "Closed", tone: "amber" },
  4: { label: "Finalized", tone: "emerald" },
  5: { label: "Cancelled", tone: "rose" },
};

const STAGES = ["Registration", "Active", "Closed", "Finalized"];

export default function RoundsPage() {
  const { account, roles, isAuthenticated, signIn } = useAuth();
  const { notify } = useToast();
  const canManageRounds = Boolean(
    isAuthenticated && (roles?.isRoundAdmin || roles?.isRoundOperator)
  );

  const [rounds, setRounds] = useState<OnChainRound[]>([]);
  const [projects, setProjects] = useState<OnChainProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [title, setTitle] = useState("GrantFlow Round 1");
  const [token, setToken] = useState<string>(PROTOCOL_ADDRESSES.testToken);
  const [minDonation, setMinDonation] = useState("1");
  const [maxDonation, setMaxDonation] = useState("10000");
  const [maxCapBps, setMaxCapBps] = useState("2500");
  const [enrollProjectId, setEnrollProjectId] = useState("1");
  const [fundAmount, setFundAmount] = useState("5000");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [roundList, projList] = await Promise.all([
        fetchOnChainRounds(),
        fetchOnChainProjects(),
      ]);
      setRounds(roundList);
      setProjects(projList);
      if (projList.length > 0) setEnrollProjectId(projList[0].id.toString());
    } catch (err) {
      notify(
        "error",
        "Failed to load rounds",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateRound = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const now = BigInt(Math.floor(Date.now() / 1000));
      const oneDay = BigInt(86400);
      await createRoundOnChain({
        title: title.trim(),
        token: token.trim() as `0x${string}`,
        regStart: now - BigInt(60),
        regEnd: now + oneDay,
        roundStart: now + oneDay,
        roundEnd: now + oneDay * BigInt(8),
        minDonationTokens: minDonation,
        maxDonationTokens: maxDonation,
        maxMatchingCapBps: BigInt(maxCapBps),
      });
      notify("success", "Funding Round Created", title.trim());
      setDrawerOpen(false);
      await loadData();
    } catch (err) {
      notify(
        "error",
        "Create round failed",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-zinc-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
            Funding Rounds
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Track round lifecycles, sponsor matching pools, and enroll approved projects.
          </p>
        </div>
        {canManageRounds ? (
          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Funding Round
          </button>
        ) : account && !isAuthenticated ? (
          <button
            onClick={signIn}
            className="px-4 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold"
          >
            Sign In to Manage / Sponsor
          </button>
        ) : null}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 rounded-xl bg-white border border-zinc-200 animate-pulse"
            />
          ))}
        </div>
      ) : rounds.length === 0 ? (
        <div className="p-12 rounded-xl bg-white border border-zinc-200 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-800">
            No funding rounds created on-chain yet.
          </p>
          <p className="text-xs text-zinc-500">
            Sign in as an Admin or Round Operator to launch the first round.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {rounds.map((round) => {
            const stateInfo = ROUND_STATES[round.state] ?? ROUND_STATES[0];
            return (
              <div
                key={round.id.toString()}
                className="p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <StatusBadge tone={stateInfo.tone}>
                        {stateInfo.label}
                      </StatusBadge>
                      <span className="text-xs font-mono text-zinc-400">
                        Round #{round.id.toString()}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-zinc-900">
                      {round.title}
                    </h2>
                    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-zinc-500">
                      <div>
                        Registration:{" "}
                        {new Date(Number(round.regStartTime) * 1000).toLocaleDateString()} –{" "}
                        {new Date(Number(round.regEndTime) * 1000).toLocaleDateString()}
                      </div>
                      <div>
                        Donation:{" "}
                        {new Date(Number(round.roundStartTime) * 1000).toLocaleDateString()} –{" "}
                        {new Date(Number(round.roundEndTime) * 1000).toLocaleDateString()}
                      </div>
                      <div>
                        Bounds: {formatWad(round.minDonation)} –{" "}
                        {formatWad(round.maxDonation)} USDC
                      </div>
                      <div>
                        Max Cap: {(Number(round.maxMatchingCapBps) / 100).toFixed(2)}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-5">
                    <div className="text-right">
                      <div className="text-xs text-zinc-500">Matching Pool</div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                        {formatWad(round.matchingPoolBalance)} USDC
                      </div>
                    </div>
                    <Link
                      href={`/donate?roundId=${round.id.toString()}`}
                      className="px-4 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      Donate
                    </Link>
                  </div>
                </div>

                {/* 4-Stage Lifecycle Stepper */}
                <div className="grid grid-cols-4 gap-2">
                  {STAGES.map((stage, idx) => {
                    const stageVal = idx + 1;
                    const completed = round.state >= stageVal && round.state !== 5;
                    return (
                      <div key={stage} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            completed ? "bg-[#0F3D3E]" : "bg-zinc-200"
                          }`}
                        />
                        <div
                          className={`text-[11px] font-medium ${
                            completed ? "text-zinc-900" : "text-zinc-400"
                          }`}
                        >
                          {stage}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Operations Bar */}
                {isAuthenticated && (
                  <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {projects.length > 0 && (
                        <>
                          <select
                            value={enrollProjectId}
                            onChange={(e) => setEnrollProjectId(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-800 text-xs"
                          >
                            {projects.map((p) => (
                              <option key={p.id.toString()} value={p.id.toString()}>
                                Project #{p.id.toString()}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={async () => {
                              try {
                                await enrollProjectOnChain(
                                  round.id,
                                  BigInt(enrollProjectId)
                                );
                                notify(
                                  "success",
                                  `Enrolled Project #${enrollProjectId}`
                                );
                                await loadData();
                              } catch (err) {
                                notify(
                                  "error",
                                  "Enroll failed",
                                  err instanceof Error ? err.message : undefined
                                );
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-xs font-medium"
                          >
                            Enroll Project
                          </button>
                        </>
                      )}

                      {canManageRounds &&
                        (round.state !== 2 ? (
                          <button
                            onClick={async () => {
                              try {
                                await setRoundStateOnChain(round.id, 2);
                                notify("success", `Round #${round.id.toString()} Active`);
                                await loadData();
                              } catch (err) {
                                notify(
                                  "error",
                                  "Activate failed",
                                  err instanceof Error ? err.message : undefined
                                );
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                          >
                            Activate & Start Window
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={async () => {
                                try {
                                  await advanceTimeToRoundStart(round.id);
                                  notify("success", "Donation window started");
                                  await loadData();
                                } catch (err) {
                                  notify(
                                    "error",
                                    "Failed to start window",
                                    err instanceof Error ? err.message : undefined
                                  );
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold"
                            >
                              Start Window
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  await setRoundStateOnChain(round.id, 3);
                                  notify("success", `Round #${round.id.toString()} Closed`);
                                  await loadData();
                                } catch (err) {
                                  notify(
                                    "error",
                                    "Close failed",
                                    err instanceof Error ? err.message : undefined
                                  );
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium"
                            >
                              Close Round
                            </button>
                          </>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={fundAmount}
                        onChange={(e) => setFundAmount(e.target.value)}
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
                        placeholder="5000"
                      />
                      <button
                        onClick={async () => {
                          try {
                            await depositMatchingFundsOnChain(
                              round.id,
                              round.token,
                              fundAmount
                            );
                            notify(
                              "success",
                              `Deposited ${fundAmount} USDC to Matching Pool`
                            );
                            await loadData();
                          } catch (err) {
                            notify(
                              "error",
                              "Deposit failed",
                              err instanceof Error ? err.message : undefined
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        + Fund Pool
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Create Funding Round"
        subtitle="Configures a new round in FundingRoundManager.sol"
      >
        <form onSubmit={handleCreateRound} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Round Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Payment Token Address
            </label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">
                Min (USDC)
              </label>
              <input
                type="text"
                required
                value={minDonation}
                onChange={(e) => setMinDonation(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">
                Max (USDC)
              </label>
              <input
                type="text"
                required
                value={maxDonation}
                onChange={(e) => setMaxDonation(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">
                Cap (bps)
              </label>
              <input
                type="number"
                required
                value={maxCapBps}
                onChange={(e) => setMaxCapBps(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
              />
            </div>
          </div>
          <p className="text-xs text-zinc-500">
            Registration opens immediately for 24h, followed by a 7-day donation window.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] disabled:opacity-60 text-white text-sm font-semibold"
          >
            {submitting ? "Creating..." : "Create Round"}
          </button>
        </form>
      </SlideOverDrawer>
    </div>
  );
}
