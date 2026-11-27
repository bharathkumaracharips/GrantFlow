"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { encodeAbiParameters, formatUnits, keccak256, parseUnits } from "viem";
import { useAuth } from "@/components/AuthProvider";
import { AddressPill } from "@/components/ui/AddressPill";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  claimPayoutOnChain,
  fetchEthBalance,
  fetchOnChainProjects,
  fetchOnChainRounds,
  fetchProjectRoundStats,
  fetchRoundCommitment,
  fetchTokenBalance,
  fetchWalletRoles,
  finalizeMatchingResultOnChain,
  formatWad,
  OnChainProject,
  OnChainRound,
  ProjectRoundStats,
  RoundCommitment,
  setReviewerOnChain,
  setRoundOperatorOnChain,
  submitMatchingResultOnChain,
  WalletRoles,
} from "@/lib/protocol";

const ZERO_BYTES32 =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

type TabId = "claims" | "settlement" | "inspector";

export default function DashboardPage() {
  const { roles, isAuthenticated, refreshRoles } = useAuth();
  const { notify } = useToast();
  const isAdmin = Boolean(isAuthenticated && roles?.isAdmin);

  const [activeTab, setActiveTab] = useState<TabId>("claims");
  const [projects, setProjects] = useState<OnChainProject[]>([]);
  const [rounds, setRounds] = useState<OnChainRound[]>([]);
  const [roundId, setRoundId] = useState("1");
  const [projectId, setProjectId] = useState("1");
  const [stats, setStats] = useState<ProjectRoundStats | null>(null);
  const [commitment, setCommitment] = useState<RoundCommitment | null>(null);
  const [directAmount, setDirectAmount] = useState("");
  const [matchingAmount, setMatchingAmount] = useState("0");
  const [merkleRootInput, setMerkleRootInput] = useState("");
  const [proofInput, setProofInput] = useState("");
  const [lookupAddress, setLookupAddress] = useState("");
  const [lookupEth, setLookupEth] = useState<bigint | null>(null);
  const [lookupUsdc, setLookupUsdc] = useState<bigint | null>(null);
  const [lookupRoles, setLookupRoles] = useState<WalletRoles | null>(null);
  const [roleTargetAddress, setRoleTargetAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [projList, roundList] = await Promise.all([
        fetchOnChainProjects(),
        fetchOnChainRounds(),
      ]);
      setProjects(projList);
      setRounds(roundList);
      if (roundList.length > 0 && !rounds.length) {
        setRoundId(roundList[0].id.toString());
      }
      if (projList.length > 0 && !projects.length) {
        setProjectId(projList[0].id.toString());
      }
    } catch {
      // Ignore if node offline
    }
  }, [projects.length, rounds.length]);

  const loadSelectedDetails = useCallback(async (rId: string, pId: string) => {
    if (!rId || !pId) return;
    try {
      const [s, c] = await Promise.all([
        fetchProjectRoundStats(BigInt(rId), BigInt(pId)),
        fetchRoundCommitment(BigInt(rId)),
      ]);
      setStats(s);
      setCommitment(c);
      setDirectAmount((prev) => prev || formatUnits(s.vaultBalance, 18));
    } catch {
      // Ignore read errors
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadSelectedDetails(roundId, projectId);
  }, [roundId, projectId, loadSelectedDetails]);

  const selectedProject = projects.find((p) => p.id.toString() === projectId);
  const selectedRound = rounds.find((r) => r.id.toString() === roundId);

  const computeSingleLeafRoot = () => {
    if (!selectedProject) {
      notify("error", "Select a registered project first");
      return;
    }
    const directStr =
      directAmount.trim() || (stats ? formatUnits(stats.vaultBalance, 18) : "0");
    if (!directAmount.trim() && stats) setDirectAmount(directStr);
    const matchingStr = matchingAmount.trim() || "0";
    const leaf = keccak256(
      encodeAbiParameters(
        [
          { type: "uint256" },
          { type: "uint256" },
          { type: "address" },
          { type: "uint256" },
          { type: "uint256" },
        ],
        [
          BigInt(roundId),
          BigInt(projectId),
          selectedProject.payoutAddress,
          parseUnits(directStr, 18),
          parseUnits(matchingStr, 18),
        ]
      )
    );
    const doubleHashed = keccak256(leaf);
    setMerkleRootInput(doubleHashed);
    notify("info", "Computed single-leaf Merkle root");
  };

  const handleSubmitRoot = async () => {
    setSubmitting(true);
    try {
      const root = (merkleRootInput.trim() || ZERO_BYTES32) as `0x${string}`;
      const snapshotHash = keccak256(root);
      const hash = await submitMatchingResultOnChain(
        BigInt(roundId),
        root,
        snapshotHash
      );
      notify("success", "Matching Root Submitted", `Tx: ${hash.slice(0, 14)}...`);
      await loadSelectedDetails(roundId, projectId);
    } catch (err) {
      notify(
        "error",
        "Submit result failed",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalize = async () => {
    setSubmitting(true);
    try {
      const hash = await finalizeMatchingResultOnChain(BigInt(roundId));
      notify("success", "Matching Result Finalized", `Tx: ${hash.slice(0, 14)}...`);
      await loadSelectedDetails(roundId, projectId);
    } catch (err) {
      notify(
        "error",
        "Finalize failed",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (!selectedProject) throw new Error("Select a registered project first");
      const proof = proofInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean) as `0x${string}`[];
      const hash = await claimPayoutOnChain(
        BigInt(roundId),
        BigInt(projectId),
        selectedProject.payoutAddress,
        directAmount,
        matchingAmount,
        proof
      );
      notify("success", "Payout Disbursed", `Tx: ${hash.slice(0, 14)}...`);
      await loadSelectedDetails(roundId, projectId);
    } catch (err) {
      notify(
        "error",
        "Claim failed",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  const checkStandaloneBalance = async (addrOverride?: string) => {
    const target = (addrOverride ?? lookupAddress).trim();
    if (!target.startsWith("0x") || target.length !== 42) {
      notify("error", "Enter a valid 42-character 0x address");
      return;
    }
    try {
      const [ethBal, usdcBal, addrRoles] = await Promise.all([
        fetchEthBalance(target as `0x${string}`),
        fetchTokenBalance(target as `0x${string}`),
        fetchWalletRoles(target as `0x${string}`),
      ]);
      setLookupAddress(target);
      setLookupEth(ethBal);
      setLookupUsdc(usdcBal);
      setLookupRoles(addrRoles);
    } catch (err) {
      notify(
        "error",
        "Balance check failed",
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const hasCommittedRoot = commitment && commitment.merkleRoot !== ZERO_BYTES32;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-zinc-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
            Operations & Claims
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Inspect escrowed vaults, settle Merkle roots, claim payouts, and manage roles.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={roundId}
            onChange={(e) => setRoundId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-800 text-xs font-medium"
          >
            {rounds.length === 0 ? (
              <option value="1">Round #1</option>
            ) : (
              rounds.map((r) => (
                <option key={r.id.toString()} value={r.id.toString()}>
                  Round #{r.id.toString()}
                </option>
              ))
            )}
          </select>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-800 text-xs font-medium"
          >
            {projects.length === 0 ? (
              <option value="1">Project #1</option>
            ) : (
              projects.map((p) => (
                <option key={p.id.toString()} value={p.id.toString()}>
                  Project #{p.id.toString()}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-sm">
          <div className="text-xs font-medium text-zinc-500">
            Escrowed Direct Donations
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1.5">
            {stats ? `${formatWad(stats.vaultBalance)} USDC` : "0 USDC"}
          </div>
          <div className="text-xs text-zinc-500 mt-1">
            {stats ? `${stats.donorCount.toString()} unique donors` : "DonationVault"}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-sm">
          <div className="text-xs font-medium text-zinc-500">
            Round Matching Pool
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
            {selectedRound
              ? `${formatWad(selectedRound.matchingPoolBalance)} USDC`
              : "0 USDC"}
          </div>
          <div className="text-xs text-zinc-500 mt-1">MatchingVault</div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-sm">
          <div className="text-xs font-medium text-zinc-500">
            Settlement Status
          </div>
          <div className="mt-2">
            <StatusBadge
              tone={
                commitment?.finalized
                  ? "emerald"
                  : hasCommittedRoot
                  ? "amber"
                  : "neutral"
              }
            >
              {commitment?.finalized
                ? "Finalized"
                : hasCommittedRoot
                ? "Challenge Window"
                : "Not Committed"}
            </StatusBadge>
          </div>
          <div className="text-[11px] font-mono text-zinc-400 mt-1.5 truncate">
            {hasCommittedRoot ? commitment.merkleRoot : "MatchingResultManager"}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-sm">
          <div className="text-xs font-medium text-zinc-500">Claim Status</div>
          <div className="mt-2">
            <StatusBadge tone={stats?.claimed ? "emerald" : "neutral"}>
              {stats?.claimed ? "Claimed" : "Unclaimed"}
            </StatusBadge>
          </div>
          {selectedProject && (
            <div className="mt-1.5">
              <AddressPill address={selectedProject.payoutAddress} />
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-zinc-200">
        {[
          { id: "claims" as TabId, label: "Payout Claims" },
          { id: "settlement" as TabId, label: "Merkle Settlement" },
          { id: "inspector" as TabId, label: "Account & Role Inspector" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              activeTab === tab.id
                ? "border-[#0F3D3E] text-zinc-900 font-semibold"
                : "border-transparent text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "claims" && (
        <form
          onSubmit={handleClaim}
          className="p-6 sm:p-8 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-5 max-w-2xl"
        >
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              Execute Merkle Payout Claim
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Submit finalized amounts and Merkle proof to DistributionManager.sol.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700">
                Direct Amount (USDC)
              </label>
              <input
                type="text"
                required
                placeholder={stats ? formatWad(stats.vaultBalance) : "0"}
                value={directAmount}
                onChange={(e) => setDirectAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700">
                Matching Amount (USDC)
              </label>
              <input
                type="text"
                required
                placeholder="0"
                value={matchingAmount}
                onChange={(e) => setMatchingAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Merkle Proof (comma-separated bytes32, leave blank for single-leaf tree)
            </label>
            <input
              type="text"
              placeholder="0x..., 0x..."
              value={proofInput}
              onChange={(e) => setProofInput(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || Boolean(stats?.claimed)}
            className="px-6 py-2.5 rounded-lg font-semibold text-white bg-[#0F3D3E] hover:bg-[#134E4F] disabled:opacity-50 transition-colors text-sm"
          >
            {stats?.claimed
              ? "Payout Claimed"
              : submitting
              ? "Claiming..."
              : "Claim Payout to Project Address"}
          </button>
        </form>
      )}

      {activeTab === "settlement" && (
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-5 max-w-2xl">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              Publish & Finalize Merkle Root
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Submit the round&apos;s Merkle root to MatchingResultManager.sol (requires publisher bond), then finalize after the challenge window.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-700">
                Merkle Root (bytes32)
              </label>
              <button
                type="button"
                onClick={computeSingleLeafRoot}
                className="text-xs font-semibold text-[#0F3D3E] hover:underline"
              >
                Compute single-leaf root from amounts
              </button>
            </div>
            <input
              type="text"
              placeholder="0x..."
              value={merkleRootInput}
              onChange={(e) => setMerkleRootInput(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submitting || !merkleRootInput}
              onClick={handleSubmitRoot}
              className="px-4 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] disabled:opacity-50 text-white text-xs font-semibold"
            >
              Submit Matching Root
            </button>
            <button
              type="button"
              disabled={
                submitting || !hasCommittedRoot || Boolean(commitment?.finalized)
              }
              onClick={handleFinalize}
              className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#F3F2EE] disabled:opacity-50 border border-zinc-200 text-zinc-800 text-xs font-semibold"
            >
              Finalize Result (Advance Window)
            </button>
          </div>
        </div>
      )}

      {activeTab === "inspector" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">
                  Standalone Account Balance & Role Tracker
                </h2>
                <p className="text-xs text-zinc-500">
                  Check live ETH, Test USDC, and on-chain roles for any Hardhat address.
                </p>
              </div>
              {selectedProject && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      checkStandaloneBalance(selectedProject.payoutAddress)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-xs text-zinc-700 font-medium"
                  >
                    Check Payout ({selectedProject.payoutAddress.slice(0, 6)}...)
                  </button>
                  <button
                    type="button"
                    onClick={() => checkStandaloneBalance(selectedProject.owner)}
                    className="px-3 py-1.5 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-xs text-zinc-700 font-medium"
                  >
                    Check Owner ({selectedProject.owner.slice(0, 6)}...)
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="0x... (paste any account address)"
                value={lookupAddress}
                onChange={(e) => setLookupAddress(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => checkStandaloneBalance()}
                className="px-5 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold whitespace-nowrap"
              >
                Check Balance
              </button>
            </div>

            {(lookupEth !== null || lookupUsdc !== null) && (
              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#F8F7F4] border border-zinc-200">
                  <div className="text-xs text-zinc-500">ETH Balance</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                    {lookupEth !== null ? `${formatWad(lookupEth)} ETH` : "—"}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F8F7F4] border border-zinc-200">
                  <div className="text-xs text-zinc-500">Test USDC Balance</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {lookupUsdc !== null ? `${formatWad(lookupUsdc)} USDC` : "—"}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F8F7F4] border border-zinc-200">
                  <div className="text-xs text-zinc-500">On-Chain Roles</div>
                  <div className="text-sm font-semibold text-indigo-800 mt-2">
                    {lookupRoles ? lookupRoles.labels.join(" · ") : "—"}
                  </div>
                </div>
              </div>
            )}
          </div>

          {isAdmin && (
            <div className="p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-4">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">
                  Role Management (Admin Only)
                </h2>
                <p className="text-xs text-zinc-500">
                  Grant on-chain Reviewer (ProjectRegistry) or Operator (FundingRoundManager) permissions.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="0x... (wallet address)"
                  value={roleTargetAddress}
                  onChange={(e) => setRoleTargetAddress(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await setReviewerOnChain(
                        roleTargetAddress.trim() as `0x${string}`,
                        true
                      );
                      notify("success", "Granted Reviewer role");
                      await refreshRoles();
                    } catch (err) {
                      notify(
                        "error",
                        "Failed to grant reviewer",
                        err instanceof Error ? err.message : undefined
                      );
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-xs font-semibold"
                >
                  + Grant Reviewer
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await setRoundOperatorOnChain(
                        roleTargetAddress.trim() as `0x${string}`,
                        true
                      );
                      notify("success", "Granted Operator role");
                      await refreshRoles();
                    } catch (err) {
                      notify(
                        "error",
                        "Failed to grant operator",
                        err instanceof Error ? err.message : undefined
                      );
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-white hover:bg-[#F3F2EE] border border-zinc-200 text-zinc-800 text-xs font-semibold"
                >
                  + Grant Operator
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
