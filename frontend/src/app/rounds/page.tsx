"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchOnChainRounds, formatWad, OnChainRound } from "@/lib/protocol";

const ROUND_STATES: Record<number, { label: string; color: string }> = {
  0: { label: "Draft", color: "bg-gray-900 text-gray-400 border-gray-700" },
  1: { label: "Registration", color: "bg-blue-950/60 text-blue-400 border-blue-800" },
  2: { label: "Active", color: "bg-emerald-950/60 text-emerald-400 border-emerald-800" },
  3: { label: "Closed", color: "bg-amber-950/60 text-amber-400 border-amber-800" },
  4: { label: "Finalized", color: "bg-purple-950/60 text-purple-400 border-purple-800" },
  5: { label: "Cancelled", color: "bg-red-950/60 text-red-400 border-red-800" },
};

export default function RoundsPage() {
  const [rounds, setRounds] = useState<OnChainRound[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchOnChainRounds();
        if (!cancelled) setRounds(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load on-chain rounds");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Funding Rounds</h1>
        <p className="text-gray-400 text-sm mt-1">
          Live rounds from <code className="text-blue-400">FundingRoundManager.sol</code>.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-300 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-400">Loading rounds from Hardhat node...</div>
      ) : rounds.length === 0 ? (
        <div className="p-10 rounded-2xl bg-gray-900/40 border border-gray-800 text-center space-y-2">
          <p className="text-gray-300 font-medium">No funding rounds created on-chain yet.</p>
          <p className="text-xs text-gray-500">
            Create a round via <code className="text-blue-400">FundingRoundManager.createRound</code> to see it here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {rounds.map((round) => {
            const stateInfo = ROUND_STATES[round.state] ?? ROUND_STATES[0];
            return (
              <div
                key={round.id.toString()}
                className="p-6 rounded-2xl bg-gray-900/60 border border-gray-800 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${stateInfo.color}`}>
                      {stateInfo.label}
                    </span>
                    <span className="text-xs text-gray-400 font-mono">
                      Token: {round.token.slice(0, 6)}...{round.token.slice(-4)}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white">
                    Round #{round.id.toString()} — {round.title}
                  </h2>
                  <p className="text-xs text-gray-400">
                    Start: {new Date(Number(round.roundStartTime) * 1000).toLocaleString()} • End:{" "}
                    {new Date(Number(round.roundEndTime) * 1000).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-8 border-t md:border-t-0 border-gray-800 pt-4 md:pt-0">
                  <div>
                    <div className="text-xs text-gray-500">Matching Pool</div>
                    <div className="text-lg font-bold text-emerald-400">
                      {formatWad(round.matchingPoolBalance)} USDC
                    </div>
                  </div>
                  <Link
                    href={`/donate?roundId=${round.id.toString()}`}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm transition-all whitespace-nowrap"
                  >
                    Donate
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
