"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  claimPayoutOnChain,
  fetchOnChainProjects,
  OnChainProject,
} from "@/lib/protocol";

export default function DashboardPage() {
  const [projects, setProjects] = useState<OnChainProject[]>([]);
  const [roundId, setRoundId] = useState("1");
  const [projectId, setProjectId] = useState("1");
  const [directAmount, setDirectAmount] = useState("");
  const [matchingAmount, setMatchingAmount] = useState("");
  const [proofInput, setProofInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchOnChainProjects();
        if (!cancelled) {
          setProjects(list);
          if (list.length > 0) setProjectId(list[0].id.toString());
        }
      } catch {
        // Ignore if node offline
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setTxHash(null);
    try {
      const selected = projects.find((p) => p.id.toString() === projectId);
      if (!selected) throw new Error("Select a registered on-chain project first");
      const proof = proofInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean) as `0x${string}`[];
      const hash = await claimPayoutOnChain(
        BigInt(roundId),
        BigInt(projectId),
        selected.payoutAddress,
        directAmount,
        matchingAmount,
        proof
      );
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Claim failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Project Owner Dashboard</h1>
        <p className="text-sm text-gray-400 mt-1">
          Submit finalized Merkle proofs to <code className="text-blue-400">DistributionManager.sol</code> to claim payouts.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-300 text-sm">
          {error}
        </div>
      )}

      {txHash && (
        <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-sm font-mono break-all">
          Payout claimed! Tx: {txHash}
        </div>
      )}

      <form
        onSubmit={handleClaim}
        className="p-8 rounded-3xl bg-gray-900/60 border border-gray-800 space-y-6 max-w-2xl"
      >
        <h2 className="text-xl font-bold text-white">Execute Merkle Payout Claim</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300">Round ID</label>
            <input
              type="number"
              min="1"
              required
              value={roundId}
              onChange={(e) => setRoundId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-950 border border-gray-800 text-white font-mono text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300">Project ID</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-950 border border-gray-800 text-white font-mono text-sm"
            >
              {projects.length === 0 ? (
                <option value="1">1 (No projects on-chain yet)</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id.toString()} value={p.id.toString()}>
                    #{p.id.toString()} ({p.payoutAddress.slice(0, 8)}...)
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300">Direct Amount (USDC)</label>
            <input
              type="text"
              required
              placeholder="0"
              value={directAmount}
              onChange={(e) => setDirectAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-950 border border-gray-800 text-white font-mono text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300">Matching Amount (USDC)</label>
            <input
              type="text"
              required
              placeholder="0"
              value={matchingAmount}
              onChange={(e) => setMatchingAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-950 border border-gray-800 text-white font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-300">
            Merkle Proof (comma-separated bytes32 hashes, leave empty for single-leaf tree)
          </label>
          <input
            type="text"
            placeholder="0x..., 0x..."
            value={proofInput}
            onChange={(e) => setProofInput(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-gray-950 border border-gray-800 text-white font-mono text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-all shadow-lg shadow-emerald-600/25"
        >
          {submitting ? "Claiming..." : "Claim Payout"}
        </button>
      </form>
    </div>
  );
}
