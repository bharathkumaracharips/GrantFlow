"use client";

import { FormEvent, useEffect, useState } from "react";
import { keccak256, toHex } from "viem";
import {
  donateOnChain,
  fetchOnChainProjects,
  fetchOnChainRounds,
  OnChainProject,
  OnChainRound,
} from "@/lib/protocol";

export default function DonatePage() {
  const [projects, setProjects] = useState<OnChainProject[]>([]);
  const [rounds, setRounds] = useState<OnChainRound[]>([]);
  const [selectedRound, setSelectedRound] = useState<string>("");
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [donationAmount, setDonationAmount] = useState<string>("10");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        if (roundList.length > 0) setSelectedRound(roundList[0].id.toString());
        if (projList.length > 0) setSelectedProject(projList[0].id.toString());
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load on-chain data");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDonate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRound || !selectedProject) return;
    setSubmitting(true);
    setError(null);
    setTxHash(null);
    try {
      const nullifier = keccak256(toHex(`donor-nullifier-${selectedRound}`));
      const hash = await donateOnChain(
        BigInt(selectedRound),
        BigInt(selectedProject),
        donationAmount,
        nullifier
      );
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Donation failed");
    } finally {
      setSubmitting(false);
    }
  };

  const amountNum = parseFloat(donationAmount) || 0;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-white">Contribute with Quadratic Matching</h1>
        <p className="text-sm text-gray-400">
          Donations are escrowed in <code className="text-blue-400">DonationVault.sol</code> via{" "}
          <code className="text-blue-400">DonationManager.sol</code>.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-300 text-sm">
          {error}
        </div>
      )}

      {txHash && (
        <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-sm font-mono break-all">
          Donation submitted! Tx: {txHash}
        </div>
      )}

      <form
        onSubmit={handleDonate}
        className="p-8 rounded-3xl bg-gray-900/60 border border-gray-800 space-y-6"
      >
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Funding Round</label>
          <select
            value={selectedRound}
            onChange={(e) => setSelectedRound(e.target.value)}
            disabled={loading || rounds.length === 0}
            className="w-full px-4 py-3 rounded-xl bg-gray-950 border border-gray-800 text-white focus:outline-none focus:border-blue-500"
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
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Select Project</label>
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            disabled={loading || projects.length === 0}
            className="w-full px-4 py-3 rounded-xl bg-gray-950 border border-gray-800 text-white focus:outline-none focus:border-blue-500"
          >
            {projects.length === 0 ? (
              <option value="">No projects registered on-chain</option>
            ) : (
              projects.map((p) => (
                <option key={p.id.toString()} value={p.id.toString()}>
                  Project #{p.id.toString()} ({p.metadataCid})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Donation Amount (USDC)</label>
          <div className="relative">
            <input
              type="number"
              value={donationAmount}
              onChange={(e) => setDonationAmount(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-gray-950 border border-gray-800 text-white focus:outline-none focus:border-blue-500 font-mono text-lg"
              placeholder="0.00"
              min="0.01"
              step="any"
            />
            <span className="absolute right-4 top-3.5 text-xs text-gray-500 font-medium">USDC</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || !selectedRound || !selectedProject || amountNum <= 0}
          className="w-full py-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-bold text-white text-base shadow-lg shadow-blue-600/25 transition-all"
        >
          {submitting ? "Confirming in MetaMask..." : `Approve & Donate ${amountNum} USDC`}
        </button>
      </form>
    </div>
  );
}
