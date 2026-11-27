"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AddressPill } from "@/components/ui/AddressPill";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import { getProjectMetadata, saveProjectMetadata } from "@/lib/metadata";
import {
  approveProjectOnChain,
  fetchOnChainProjects,
  fetchOnChainRounds,
  fetchProjectRoundStats,
  formatWad,
  OnChainProject,
  OnChainRound,
  ProjectRoundStats,
  registerProjectOnChain,
} from "@/lib/protocol";

const STATUS_META: Record<
  number,
  { label: string; tone: "neutral" | "amber" | "emerald" | "rose" }
> = {
  0: { label: "None", tone: "neutral" },
  1: { label: "Pending Review", tone: "amber" },
  2: { label: "Approved", tone: "emerald" },
  3: { label: "Suspended", tone: "amber" },
  4: { label: "Rejected", tone: "rose" },
};

export default function ProjectsPage() {
  const { account, roles, isAuthenticated, signIn } = useAuth();
  const { notify } = useToast();
  const canReview = Boolean(
    isAuthenticated && (roles?.isRegistryAdmin || roles?.isReviewer)
  );

  const [projects, setProjects] = useState<OnChainProject[]>([]);
  const [rounds, setRounds] = useState<OnChainRound[]>([]);
  const [selectedRoundId, setSelectedRoundId] = useState<string>("");
  const [statsByProject, setStatsByProject] = useState<
    Record<string, ProjectRoundStats>
  >({});
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [payoutAddress, setPayoutAddress] = useState("");
  const [metadataCid, setMetadataCid] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [projectCategory, setProjectCategory] = useState("Infrastructure");
  const [projectDescription, setProjectDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadStats = useCallback(
    async (roundIdStr: string, projList: OnChainProject[]) => {
      if (!roundIdStr || projList.length === 0) {
        setStatsByProject({});
        return;
      }
      const entries = await Promise.all(
        projList.map(async (p) => {
          const s = await fetchProjectRoundStats(BigInt(roundIdStr), p.id);
          return [p.id.toString(), s] as const;
        })
      );
      setStatsByProject(Object.fromEntries(entries));
    },
    []
  );

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const [list, roundList] = await Promise.all([
        fetchOnChainProjects(),
        fetchOnChainRounds(),
      ]);
      setProjects(list);
      setRounds(roundList);
      const activeRound =
        selectedRoundId ||
        (roundList.find((r) => r.state === 2) ?? roundList[0])?.id.toString() ||
        "";
      if (!selectedRoundId && activeRound) setSelectedRoundId(activeRound);
      await loadStats(activeRound, list);
    } catch (err) {
      notify(
        "error",
        "Failed to load projects",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [loadStats, notify, selectedRoundId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (selectedRoundId) {
      loadStats(selectedRoundId, projects).catch(() => {});
    }
  }, [selectedRoundId, projects, loadStats]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== "all" && String(p.status) !== statusFilter) {
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.id.toString().includes(q) ||
        p.owner.toLowerCase().includes(q) ||
        p.payoutAddress.toLowerCase().includes(q) ||
        p.metadataCid.toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cid =
        metadataCid.trim() ||
        `bafybeig${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      const hash = await registerProjectOnChain(
        payoutAddress.trim() as `0x${string}`,
        cid
      );
      if (projectTitle.trim()) {
        saveProjectMetadata(cid, {
          title: projectTitle.trim(),
          category: projectCategory,
          description: projectDescription.trim(),
        });
      }
      notify("success", "Project Registered", `Tx: ${hash.slice(0, 12)}...`);
      setPayoutAddress("");
      setMetadataCid("");
      setProjectTitle("");
      setProjectDescription("");
      setDrawerOpen(false);
      await loadProjects();
    } catch (err) {
      notify(
        "error",
        "Registration failed",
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
            Projects Directory
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Browse verified public goods projects and track round contributions.
          </p>
        </div>

        {isAuthenticated ? (
          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Register Project
          </button>
        ) : account ? (
          <button
            onClick={signIn}
            className="px-4 py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold transition-colors"
          >
            Sign In to Register
          </button>
        ) : null}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: `All (${projects.length})` },
            {
              id: "2",
              label: `Approved (${projects.filter((p) => p.status === 2).length})`,
            },
            {
              id: "1",
              label: `Pending (${projects.filter((p) => p.status === 1).length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                statusFilter === tab.id
                  ? "bg-white border-zinc-300 text-zinc-900 shadow-sm"
                  : "bg-transparent border-transparent text-zinc-600 hover:bg-white/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {rounds.length > 0 && (
            <select
              value={selectedRoundId}
              onChange={(e) => setSelectedRoundId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-800 text-xs font-medium"
            >
              {rounds.map((r) => (
                <option key={r.id.toString()} value={r.id.toString()}>
                  Round #{r.id.toString()} Stats
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search ID, address, CID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 text-xs w-52 focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 rounded-xl bg-white border border-zinc-200 animate-pulse"
            />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="p-12 rounded-xl bg-white border border-zinc-200 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-800">
            No matching projects found.
          </p>
          <p className="text-xs text-zinc-500">
            Register a new project on-chain or adjust your search filters.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((project) => {
            const meta = STATUS_META[project.status] ?? STATUS_META[0];
            const stats = statsByProject[project.id.toString()];
            const profile = getProjectMetadata(project.metadataCid, project.id);
            const totalRoundRaised = Object.values(statsByProject).reduce(
              (acc, s) => acc + s.donationTotal,
              BigInt(0)
            );
            const sharePct =
              stats && totalRoundRaised > BigInt(0)
                ? Number((stats.donationTotal * BigInt(100)) / totalRoundRaised)
                : 0;
            return (
              <div
                key={project.id.toString()}
                className="p-5 rounded-xl bg-white border border-zinc-200 shadow-sm flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                      {profile && (
                        <StatusBadge tone="neutral">{profile.category}</StatusBadge>
                      )}
                    </div>
                    <span className="text-xs font-mono text-zinc-400">
                      #{project.id.toString()}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-zinc-900">
                      {profile ? profile.title : `Project #${project.id.toString()}`}
                    </h3>
                    <p className="text-xs text-zinc-600 mt-1 line-clamp-2">
                      {profile?.description || project.metadataCid}
                    </p>
                  </div>

                  {stats && totalRoundRaised > BigInt(0) && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-zinc-500">
                        <span>Round Share</span>
                        <span className="font-mono tabular-nums">{sharePct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className="h-full bg-[#0F3D3E] rounded-full transition-all"
                          style={{ width: `${Math.max(sharePct, 4)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span>Payout:</span>
                    <AddressPill address={project.payoutAddress} />
                  </div>

                  {stats && (
                    <div className="p-3 rounded-lg bg-[#F8F7F4] border border-zinc-200/80 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-zinc-400">Enrolled</div>
                        <div
                          className={`font-semibold mt-0.5 ${
                            stats.enrolled ? "text-emerald-700" : "text-zinc-500"
                          }`}
                        >
                          {stats.enrolled ? "Yes" : "No"}
                        </div>
                      </div>
                      <div>
                        <div className="text-zinc-400">Raised</div>
                        <div className="font-mono font-semibold text-zinc-900 tabular-nums mt-0.5">
                          {formatWad(stats.donationTotal)}
                        </div>
                      </div>
                      <div>
                        <div className="text-zinc-400">Donors</div>
                        <div className="font-mono font-semibold text-zinc-900 tabular-nums mt-0.5">
                          {stats.donorCount.toString()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-zinc-100 flex items-center gap-2">
                  {project.status === 1 && canReview && (
                    <button
                      onClick={async () => {
                        try {
                          await approveProjectOnChain(project.id);
                          notify(
                            "success",
                            `Project #${project.id.toString()} Approved`
                          );
                          await loadProjects();
                        } catch (err) {
                          notify(
                            "error",
                            "Approve failed",
                            err instanceof Error ? err.message : undefined
                          );
                        }
                      }}
                      className="px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
                    >
                      Approve
                    </button>
                  )}
                  <Link
                    href={`/donate?projectId=${project.id.toString()}`}
                    className="flex-1 text-center py-2 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-xs font-semibold transition-colors"
                  >
                    Donate
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Register Project On-Chain"
        subtitle="Submits a profile to ProjectRegistry.sol"
      >
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Project Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Zero-Knowledge State Compression"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Category
            </label>
            <select
              value={projectCategory}
              onChange={(e) => setProjectCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:border-[#0F3D3E]"
            >
              <option>Infrastructure</option>
              <option>Privacy &amp; ZK</option>
              <option>Developer Tools</option>
              <option>Open Science</option>
              <option>Climate</option>
              <option>Governance</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Short Description
            </label>
            <textarea
              rows={2}
              placeholder="What public good does this project build?"
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-xs focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-700">
                Payout Address
              </label>
              {account && (
                <button
                  type="button"
                  onClick={() => setPayoutAddress(account)}
                  className="text-xs font-medium text-[#0F3D3E] hover:underline"
                >
                  Use connected wallet
                </button>
              )}
            </div>
            <input
              type="text"
              required
              placeholder="0x..."
              value={payoutAddress}
              onChange={(e) => setPayoutAddress(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Metadata IPFS CID (optional — auto-generated if blank)
            </label>
            <input
              type="text"
              placeholder="bafybeih..."
              value={metadataCid}
              onChange={(e) => setMetadataCid(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 font-mono text-xs focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? "Confirming in MetaMask..." : "Register Project"}
          </button>
        </form>
      </SlideOverDrawer>
    </div>
  );
}
