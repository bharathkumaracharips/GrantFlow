"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  fetchOnChainProjects,
  OnChainProject,
  registerProjectOnChain,
} from "@/lib/protocol";

const STATUS_LABELS: Record<number, string> = {
  0: "Pending",
  1: "Approved",
  2: "Rejected",
  3: "Suspended",
};

function shorten(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<OnChainProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [payoutAddress, setPayoutAddress] = useState("");
  const [metadataCid, setMetadataCid] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchOnChainProjects();
      setProjects(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load on-chain projects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await registerProjectOnChain(
        payoutAddress.trim() as `0x${string}`,
        metadataCid.trim()
      );
      setPayoutAddress("");
      setMetadataCid("");
      setShowForm(false);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-gray-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Explore Projects</h1>
          <p className="text-gray-400 text-sm mt-1">
            Live projects registered in <code className="text-blue-400">ProjectRegistry.sol</code>.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm transition-all shadow-lg shadow-blue-600/20"
        >
          {showForm ? "Cancel" : "+ Register New Project"}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-300 text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleRegister}
          className="p-6 rounded-2xl bg-gray-900/80 border border-gray-800 space-y-4 max-w-xl"
        >
          <h2 className="text-lg font-bold text-white">Register Project On-Chain</h2>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300">Payout Address</label>
            <input
              type="text"
              required
              placeholder="0x..."
              value={payoutAddress}
              onChange={(e) => setPayoutAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-950 border border-gray-800 text-white font-mono text-sm focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300">Metadata IPFS CID</label>
            <input
              type="text"
              required
              placeholder="bafybeih..."
              value={metadataCid}
              onChange={(e) => setMetadataCid(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-950 border border-gray-800 text-white font-mono text-sm focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {submitting ? "Submitting..." : "Submit Transaction"}
          </button>
        </form>
      )}

      {loading ? (
        <div className="text-sm text-gray-400">Loading projects from Hardhat node...</div>
      ) : projects.length === 0 ? (
        <div className="p-10 rounded-2xl bg-gray-900/40 border border-gray-800 text-center space-y-2">
          <p className="text-gray-300 font-medium">No projects registered on-chain yet.</p>
          <p className="text-xs text-gray-500">
            Click &ldquo;+ Register New Project&rdquo; above to register the first project on Hardhat.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-6">
          {projects.map((project) => (
            <div
              key={project.id.toString()}
              className="p-6 rounded-2xl bg-gray-900/60 border border-gray-800 hover:border-gray-700 transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-950/60 text-blue-400 border border-blue-900/60">
                    {STATUS_LABELS[project.status] ?? "Unknown"}
                  </span>
                  <span className="text-xs text-gray-500 font-mono">
                    Owner {shorten(project.owner)}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  Project #{project.id.toString()}
                </h3>
                <p className="text-xs text-gray-400 font-mono break-all">
                  CID: {project.metadataCid}
                </p>
                <p className="text-xs text-gray-500 font-mono">
                  Payout: {shorten(project.payoutAddress)}
                </p>
              </div>

              <div className="pt-6 border-t border-gray-800/80 mt-6">
                <Link
                  href={`/donate?projectId=${project.id.toString()}`}
                  className="block w-full text-center py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold text-white text-sm transition-all"
                >
                  Donate & Match
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
