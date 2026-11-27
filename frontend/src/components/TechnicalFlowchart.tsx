"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";

const GITHUB_BLOB_BASE =
  "https://github.com/bharathkumaracharips/GrantFlow/blob/main";

interface CodeTrace {
  layer: "Smart Contracts" | "Rust Backend" | "Frontend";
  file: string;
  startLine: number;
  endLine: number;
  snippet: string;
}

interface FlowStage {
  id: number;
  title: string;
  tag: string;
  tech: string;
  command: string;
  achieve: string;
  traces: CodeTrace[];
  x: number;
  y: number;
}

const STAGES: FlowStage[] = [
  {
    id: 1,
    title: "Hardhat 3 Node & Deploy",
    tag: "INFRASTRUCTURE",
    tech: "Solidity 0.8.24 · Ignition",
    command:
      "npx hardhat node && npx hardhat run scripts/deploy.ts --network localhost",
    achieve:
      "Spins up a local EVM chain (Chain ID 31338) with rotated BIP-39 accounts, deploys all 14 contracts, and syncs env files across frontend & backend.",
    traces: [
      {
        layer: "Smart Contracts",
        file: "contracts/ignition/modules/GrantFlow.ts",
        startLine: 6,
        endLine: 45,
        snippet: `export default buildModule("GrantFlowModule", (m) => {
  const deployer = m.getAccount(0);
  const token = m.contract("TestToken", ["USDC Mock", "USDC", 18]);
  const projectRegistry = m.contract("ProjectRegistry", [deployer]);
  const fundingRoundManager = m.contract("FundingRoundManager", [deployer, projectRegistry]);
  ...
});`,
      },
      {
        layer: "Rust Backend",
        file: "backend/services/api/src/main.rs",
        startLine: 155,
        endLine: 185,
        snippet: `async fn get_protocol_config() -> Json<ProtocolConfigResponse> {
  Json(ProtocolConfigResponse {
    rpc_url: env_or("RPC_URL", "http://127.0.0.1:8545"),
    chain_id: std::env::var("CHAIN_ID").ok().and_then(|v| v.parse().ok()).unwrap_or(31338),
    hardhat_artifacts_dir: env_or("HARDHAT_ARTIFACTS_DIR", "../contracts/artifacts/contracts/core"),
    ...
  })
}`,
      },
      {
        layer: "Frontend",
        file: "frontend/src/lib/contracts.ts",
        startLine: 1,
        endLine: 18,
        snippet: `export * from "./abis.generated";
export const HARDHAT_CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 31338);
export const HARDHAT_RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";
export const PROTOCOL_ADDRESSES = {
  projectRegistry: (process.env.NEXT_PUBLIC_PROJECT_REGISTRY_ADDRESS || ZERO_ADDRESS) as \`0x\${string}\`,
  ...
};`,
      },
    ],
    x: 40,
    y: 30,
  },
  {
    id: 2,
    title: "MetaMask & On-Chain RBAC",
    tag: "AUTHENTICATION",
    tech: "Viem · personal_sign",
    command: "fetchWalletRoles(addr) → personal_sign(message, account)",
    achieve:
      "Connects MetaMask to 127.0.0.1:8545 (31338), reads Admin / Reviewer / Operator roles live from contracts, and gates UI actions.",
    traces: [
      {
        layer: "Smart Contracts",
        file: "contracts/contracts/core/ProjectRegistry.sol",
        startLine: 18,
        endLine: 41,
        snippet: `modifier onlyAdmin() {
  if (msg.sender != admin) revert Errors.Unauthorized();
  _;
}
modifier onlyAdminOrReviewer() {
  if (msg.sender != admin && !reviewers[msg.sender]) revert Errors.Unauthorized();
  _;
}`,
      },
      {
        layer: "Rust Backend",
        file: "backend/services/indexer/src/main.rs",
        startLine: 10,
        endLine: 48,
        snippet: `pub struct ProtocolConfig {
  pub rpc_url: String,
  pub chain_id: u64,
  pub hardhat_artifacts_dir: String,
  pub project_registry: String,
  ...
}`,
      },
      {
        layer: "Frontend",
        file: "frontend/src/lib/protocol.ts",
        startLine: 360,
        endLine: 422,
        snippet: `export async function fetchWalletRoles(account: \`0x\${string}\`): Promise<WalletRoles> {
  const [registryAdmin, isReviewer, roundAdmin, isRoundOperator, resultAdmin] =
    await Promise.all([
      client.readContract({ address: PROTOCOL_ADDRESSES.projectRegistry, abi: PROJECT_REGISTRY_ABI, functionName: "admin" }),
      client.readContract({ address: PROTOCOL_ADDRESSES.projectRegistry, abi: PROJECT_REGISTRY_ABI, functionName: "reviewers", args: [account] }),
      ...
    ]);
}`,
      },
    ],
    x: 340,
    y: 30,
  },
  {
    id: 3,
    title: "Registry & Round Lifecycle",
    tag: "GOVERNANCE",
    tech: "ProjectRegistry · RoundMgr",
    command:
      "registerProject() → setProjectStatus(Approved) → createRound() → enrollProject()",
    achieve:
      "Builders register projects with IPFS CIDs, Reviewers approve them, and Operators launch rounds with min/max bounds and matching caps.",
    traces: [
      {
        layer: "Smart Contracts",
        file: "contracts/contracts/core/FundingRoundManager.sol",
        startLine: 41,
        endLine: 89,
        snippet: `function createRound(string calldata title, address token, uint64 regStart, uint64 regEnd, ...)
  external override onlyAdminOrOperator returns (uint256 roundId) {
  if (regStart >= regEnd || regEnd > roundStart || roundStart >= roundEnd)
    revert Errors.InvalidTimestamps();
  roundId = nextRoundId++;
  ...
}`,
      },
      {
        layer: "Rust Backend",
        file: "backend/services/indexer/src/main.rs",
        startLine: 55,
        endLine: 88,
        snippet: `pub enum IndexedProtocolEvent {
  ProjectRegistered { project_id: u64, owner: String, payout_address: String, metadata_cid: String },
  RoundCreated { round_id: u64, title: String, token: String, reg_start: u64, reg_end: u64, ... },
  ...
}`,
      },
      {
        layer: "Frontend",
        file: "frontend/src/lib/protocol.ts",
        startLine: 183,
        endLine: 250,
        snippet: `export async function registerProjectOnChain(payoutAddress: \`0x\${string}\`, metadataCid: string) {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.projectRegistry,
    abi: PROJECT_REGISTRY_ABI,
    functionName: "registerProject",
    args: [payoutAddress, metadataCid],
  });
}`,
      },
    ],
    x: 640,
    y: 30,
  },
  {
    id: 4,
    title: "Escrow Vaults & Donations",
    tag: "CAPITAL CUSTODY",
    tech: "TestToken · Vaults",
    command:
      "depositMatchingFunds() | TestToken.approve() → DonationManager.donate()",
    achieve:
      "Sponsors fund MatchingVault; verified donors contribute Test USDC with Sybil nullifiers into DonationVault.",
    traces: [
      {
        layer: "Smart Contracts",
        file: "contracts/contracts/core/DonationManager.sol",
        startLine: 50,
        endLine: 88,
        snippet: `function donate(uint256 roundId, uint256 projectId, uint256 amount, bytes32 identityNullifier, bytes calldata identityProof) external override {
  if (!roundManager.isDonationPeriodActive(roundId)) revert Errors.RoundNotActive();
  if (!roundManager.isProjectEnrolled(roundId, projectId)) revert Errors.ProjectNotApproved();
  ...
  donationVault.deposit(roundId, projectId, round.token, amount);
}`,
      },
      {
        layer: "Rust Backend",
        file: "backend/services/indexer/src/main.rs",
        startLine: 68,
        endLine: 82,
        snippet: `DonationSubmitted {
  round_id: u64,
  project_id: u64,
  donor: String,
  identity_nullifier: String,
  amount_wad: U256,
  tx_hash: String,
}`,
      },
      {
        layer: "Frontend",
        file: "frontend/src/lib/protocol.ts",
        startLine: 285,
        endLine: 312,
        snippet: `export async function donateOnChain(roundId: bigint, projectId: bigint, amountTokens: string, identityNullifier: \`0x\${string}\`) {
  const amountWei = parseUnits(amountTokens, 18);
  await writeWithSafeGas({ address: PROTOCOL_ADDRESSES.testToken, abi: TEST_TOKEN_ABI, functionName: "approve", args: [PROTOCOL_ADDRESSES.donationManager, amountWei] });
  return writeWithSafeGas({ address: PROTOCOL_ADDRESSES.donationManager, abi: DONATION_MANAGER_ABI, functionName: "donate", args: [roundId, projectId, amountWei, identityNullifier, "0x"] });
}`,
      },
    ],
    x: 640,
    y: 205,
  },
  {
    id: 5,
    title: "Rust QF & Merkle Engine",
    tag: "OFF-CHAIN COMPUTE",
    tech: "Rust · Axum · 18-dec WAD",
    command: "cargo run -p api && POST /api/matching/calculate",
    achieve:
      "Aggregates donations by identity nullifier, computes Babylonian √ matching allocations in WAD, and generates deterministic Merkle proofs.",
    traces: [
      {
        layer: "Smart Contracts",
        file: "contracts/contracts/libraries/FixedPointMath.sol",
        startLine: 1,
        endLine: 40,
        snippet: `library FixedPointMath {
  uint256 internal constant WAD = 1e18;
  // Deterministic 18-decimal WAD fixed-point arithmetic matching Rust engine
  function mulWad(uint256 x, uint256 y) internal pure returns (uint256) { ... }
  function sqrtWad(uint256 x) internal pure returns (uint256) { ... }
}`,
      },
      {
        layer: "Rust Backend",
        file: "backend/services/matching-engine/src/qf.rs",
        startLine: 40,
        endLine: 95,
        snippet: `pub fn calculate_round_matching(
  round_id: u64,
  matching_pool_wad: U256,
  max_matching_cap_bps: u64,
  payout_addresses: &HashMap<u64, [u8; 20]>,
  contributions: &[RawContribution],
) -> QFResult {
  // Aggregate by (project_id, identity_nullifier) -> sum sqrt -> square -> normalize
}`,
      },
      {
        layer: "Frontend",
        file: "frontend/src/app/dashboard/page.tsx",
        startLine: 98,
        endLine: 132,
        snippet: `const computeSingleLeafRoot = () => {
  const leaf = keccak256(encodeAbiParameters(
    [{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }, { type: "uint256" }],
    [BigInt(roundId), BigInt(projectId), selectedProject.payoutAddress, parseUnits(directStr, 18), parseUnits(matchingStr, 18)]
  ));
  setMerkleRootInput(keccak256(leaf));
};`,
      },
    ],
    x: 340,
    y: 205,
  },
  {
    id: 6,
    title: "Optimistic Settlement & Claim",
    tag: "DISBURSEMENT",
    tech: "ResultMgr · DistributionMgr",
    command:
      "submitMatchingResult() → finalizeResult() → claimPayout(merkleProof)",
    achieve:
      "Commits the Merkle root with an ETH bond, enforces the challenge window, and releases direct + matching USDC to project payout addresses.",
    traces: [
      {
        layer: "Smart Contracts",
        file: "contracts/contracts/core/DistributionManager.sol",
        startLine: 60,
        endLine: 105,
        snippet: `function claimPayout(uint256 roundId, uint256 projectId, address payoutAddress, uint256 directDonationsAmount, uint256 matchingAmount, bytes32[] calldata merkleProof) external override nonReentrant {
  if (_claimed[roundId][projectId]) revert Errors.AlreadyClaimed();
  bytes32 root = resultManager.getFinalizedRoot(roundId);
  bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(roundId, projectId, payoutAddress, directDonationsAmount, matchingAmount))));
  if (!MerkleProofLib.verify(merkleProof, root, leaf)) revert Errors.InvalidProof();
  _claimed[roundId][projectId] = true;
}`,
      },
      {
        layer: "Rust Backend",
        file: "backend/services/api/src/main.rs",
        startLine: 86,
        endLine: 135,
        snippet: `async fn calculate_matching(Json(payload): Json<CalculateMatchingRequest>) -> Result<impl IntoResponse, StatusCode> {
  let result = QFEngine::calculate_round_matching(payload.round_id, pool_wad, payload.max_matching_cap_bps, &payouts, &contributions);
  Ok(Json(result))
}`,
      },
      {
        layer: "Frontend",
        file: "frontend/src/lib/protocol.ts",
        startLine: 313,
        endLine: 335,
        snippet: `export async function claimPayoutOnChain(roundId: bigint, projectId: bigint, payoutAddress: \`0x\${string}\`, directAmountTokens: string, matchingAmountTokens: string, proof: \`0x\${string}\`[]) {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.distributionManager,
    abi: DISTRIBUTION_MANAGER_ABI,
    functionName: "claimPayout",
    args: [roundId, projectId, payoutAddress, parseUnits(directAmountTokens, 18), parseUnits(matchingAmountTokens, 18), proof],
  });
}`,
      },
    ],
    x: 40,
    y: 205,
  },
];

const CARD_W = 240;
const CARD_H = 104;

const EDGES = [
  {
    path: `M ${40 + CARD_W} ${30 + CARD_H / 2} L 340 ${30 + CARD_H / 2}`,
  },
  {
    path: `M ${340 + CARD_W} ${30 + CARD_H / 2} L 640 ${30 + CARD_H / 2}`,
  },
  {
    path: `M ${640 + CARD_W / 2} ${30 + CARD_H} L ${640 + CARD_W / 2} 205`,
  },
  {
    path: `M 640 ${205 + CARD_H / 2} L ${340 + CARD_W} ${205 + CARD_H / 2}`,
  },
  {
    path: `M 340 ${205 + CARD_H / 2} L ${40 + CARD_W} ${205 + CARD_H / 2}`,
  },
];

const LAYER_BADGE: Record<CodeTrace["layer"], string> = {
  "Smart Contracts": "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Rust Backend": "bg-amber-50 text-amber-800 border-amber-200",
  Frontend: "bg-indigo-50 text-indigo-800 border-indigo-200",
};

export function TechnicalFlowchart() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard errors
    }
  };

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STAGES.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [playing]);

  const stage = STAGES[activeIdx];

  return (
    <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header & Tour Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            A-to-Z Technical Tour &amp; Code Traceability
          </div>
          <h2 className="text-lg font-bold text-zinc-900 mt-0.5">
            Click any stage to inspect exact Smart Contract, Rust &amp; Frontend files
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setActiveIdx((prev) => (prev - 1 + STAGES.length) % STAGES.length);
            }}
            className="p-2 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-zinc-700"
            aria-label="Previous stage"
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
                Pause Tour
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Play Tour
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setActiveIdx((prev) => (prev + 1) % STAGES.length);
            }}
            className="p-2 rounded-lg bg-[#F3F2EE] hover:bg-zinc-200 border border-zinc-200 text-zinc-700"
            aria-label="Next stage"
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

      {/* SVG Flowchart */}
      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 920 340"
          className="w-full min-w-[740px] h-auto select-none"
          role="img"
          aria-label="GrantFlow A-to-Z technical flowchart"
        >
          <defs>
            <marker
              id="flow-arrow-active"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0F3D3E" />
            </marker>
            <marker
              id="flow-arrow-muted"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#A1A1AA" />
            </marker>
          </defs>

          {EDGES.map((edge, idx) => {
            const isActiveEdge = idx === activeIdx || idx === activeIdx - 1;
            const isTraveling = idx === activeIdx;
            return (
              <g key={idx}>
                <path
                  d={edge.path}
                  fill="none"
                  stroke={isActiveEdge ? "#0F3D3E" : "#D4D4D8"}
                  strokeWidth={isActiveEdge ? 2.25 : 1.5}
                  markerEnd={
                    isActiveEdge
                      ? "url(#flow-arrow-active)"
                      : "url(#flow-arrow-muted)"
                  }
                />
                {isTraveling && (
                  <circle
                    r="4.5"
                    fill="#10B981"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  >
                    <animateMotion
                      dur="1.4s"
                      repeatCount="indefinite"
                      path={edge.path}
                    />
                  </circle>
                )}
              </g>
            );
          })}

          {STAGES.map((s, idx) => {
            const isCurrent = idx === activeIdx;
            const isCompleted = idx < activeIdx;
            return (
              <g
                key={s.id}
                onClick={() => {
                  setPlaying(false);
                  setActiveIdx(idx);
                }}
                className="cursor-pointer"
              >
                <rect
                  x={s.x}
                  y={s.y}
                  width={CARD_W}
                  height={CARD_H}
                  rx={12}
                  fill={isCurrent ? "#ECFDF5" : "#F8F7F4"}
                  stroke={
                    isCurrent
                      ? "#0F3D3E"
                      : isCompleted
                      ? "#059669"
                      : "#E4E4E7"
                  }
                  strokeWidth={isCurrent ? 2 : 1.25}
                />
                <circle
                  cx={s.x + 24}
                  cy={s.y + 24}
                  r={11}
                  fill={isCurrent || isCompleted ? "#0F3D3E" : "#E4E4E7"}
                />
                <text
                  x={s.x + 24}
                  y={s.y + 28}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={isCurrent || isCompleted ? "#FFFFFF" : "#52525B"}
                >
                  {s.id}
                </text>
                <text
                  x={s.x + 44}
                  y={s.y + 27}
                  fontSize="9.5"
                  fontWeight="700"
                  letterSpacing="0.06em"
                  fill={isCurrent ? "#047857" : "#71717A"}
                >
                  {s.tag}
                </text>
                <text
                  x={s.x + 16}
                  y={s.y + 56}
                  fontSize="13.5"
                  fontWeight="700"
                  fill="#18181B"
                >
                  {s.title}
                </text>
                <text
                  x={s.x + 16}
                  y={s.y + 80}
                  fontSize="11"
                  fontFamily="ui-monospace, monospace"
                  fill="#52525B"
                >
                  {s.tech}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Stage Summary & Code Traceability */}
      <div className="p-5 rounded-xl bg-[#F8F7F4] border border-zinc-200 space-y-5">
        <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-zinc-200/80">
          {STAGES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setPlaying(false);
                setActiveIdx(idx);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                idx === activeIdx
                  ? "bg-[#0F3D3E] text-white font-semibold"
                  : "bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100"
              }`}
            >
              {s.id}. {s.title}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#0F3D3E] text-white text-[11px] font-semibold">
              Stage {stage.id} / {STAGES.length}
            </span>
            <span className="text-sm font-bold text-zinc-900">
              {stage.title}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 font-mono text-xs text-[#0F3D3E] bg-white px-3 py-2 rounded-lg border border-zinc-200">
            <span className="overflow-x-auto whitespace-nowrap">{stage.command}</span>
            <button
              type="button"
              onClick={() => copyText(`cmd-${stage.id}`, stage.command)}
              className="p-1 rounded hover:bg-zinc-100 text-zinc-500 shrink-0"
              title="Copy command"
            >
              {copiedKey === `cmd-${stage.id}` ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          <p className="text-xs text-zinc-700 leading-relaxed">
            {stage.achieve}
          </p>
        </div>

        {/* 3-Layer Code Traceability Cards */}
        <div className="grid lg:grid-cols-3 gap-4">
          {stage.traces.map((trace) => {
            const url = `${GITHUB_BLOB_BASE}/${trace.file}#L${trace.startLine}-L${trace.endLine}`;
            const snippetKey = `snip-${stage.id}-${trace.layer}`;
            return (
              <div
                key={`${trace.layer}-${trace.file}`}
                className="p-4 rounded-xl bg-white border border-zinc-200 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${LAYER_BADGE[trace.layer]}`}
                    >
                      {trace.layer}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-zinc-500">
                        L{trace.startLine}–L{trace.endLine}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(snippetKey, trace.snippet)}
                        className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700"
                        title="Copy code snippet"
                      >
                        {copiedKey === snippetKey ? (
                          <Check className="w-3 h-3 text-emerald-700" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>

                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-1.5 font-mono text-[11px] font-semibold text-zinc-800 hover:text-[#0F3D3E]"
                    title="View exact lines on GitHub"
                  >
                    <span className="inline-flex items-center gap-1 truncate">
                      <FileCode2 className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#0F3D3E] shrink-0" />
                      <span className="truncate">{trace.file}</span>
                    </span>
                    <ExternalLink className="w-3 h-3 text-zinc-400 group-hover:text-[#0F3D3E] shrink-0" />
                  </a>

                  <pre className="p-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200/80 font-mono text-[10px] text-zinc-800 overflow-x-auto leading-relaxed">
                    <code>{trace.snippet}</code>
                  </pre>
                </div>

                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D3E] hover:underline"
                >
                  <span>Open on GitHub (#L{trace.startLine}-L{trace.endLine})</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
