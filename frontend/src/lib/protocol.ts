import {
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  formatUnits,
  http,
  parseUnits,
} from "viem";
import {
  DONATION_MANAGER_ABI,
  DISTRIBUTION_MANAGER_ABI,
  FUNDING_ROUND_MANAGER_ABI,
  HARDHAT_CHAIN_ID,
  HARDHAT_RPC_URL,
  MATCHING_VAULT_ABI,
  PROJECT_REGISTRY_ABI,
  PROTOCOL_ADDRESSES,
  TEST_TOKEN_ABI,
} from "./contracts";

export const hardhatLocalChain = defineChain({
  id: HARDHAT_CHAIN_ID,
  name: "Hardhat Localhost",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [HARDHAT_RPC_URL] },
  },
});

export function getPublicClient() {
  return createPublicClient({
    chain: hardhatLocalChain,
    transport: http(HARDHAT_RPC_URL),
  });
}

export function getWalletClient() {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("MetaMask is not installed");
  }
  return createWalletClient({
    chain: hardhatLocalChain,
    transport: custom(window.ethereum),
  });
}

export interface OnChainProject {
  id: bigint;
  owner: `0x${string}`;
  payoutAddress: `0x${string}`;
  metadataCid: string;
  status: number;
  createdAt: bigint;
  updatedAt: bigint;
}

export interface OnChainRound {
  id: bigint;
  title: string;
  token: `0x${string}`;
  regStartTime: bigint;
  regEndTime: bigint;
  roundStartTime: bigint;
  roundEndTime: bigint;
  minDonation: bigint;
  maxDonation: bigint;
  maxMatchingCapBps: bigint;
  state: number;
  matchingPoolBalance: bigint;
}

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export function isConfiguredAddress(addr: string): boolean {
  return addr.toLowerCase() !== ZERO_ADDRESS;
}

export async function fetchOnChainProjects(): Promise<OnChainProject[]> {
  if (!isConfiguredAddress(PROTOCOL_ADDRESSES.projectRegistry)) return [];
  const client = getPublicClient();
  const nextId = await client.readContract({
    address: PROTOCOL_ADDRESSES.projectRegistry,
    abi: PROJECT_REGISTRY_ABI,
    functionName: "nextProjectId",
  });
  const count = Number(nextId);
  const projects: OnChainProject[] = [];
  for (let i = 1; i < count; i++) {
    const p = await client.readContract({
      address: PROTOCOL_ADDRESSES.projectRegistry,
      abi: PROJECT_REGISTRY_ABI,
      functionName: "getProject",
      args: [BigInt(i)],
    });
    projects.push(p as OnChainProject);
  }
  return projects;
}

export async function fetchOnChainRounds(): Promise<OnChainRound[]> {
  if (!isConfiguredAddress(PROTOCOL_ADDRESSES.fundingRoundManager)) return [];
  const client = getPublicClient();
  const nextId = await client.readContract({
    address: PROTOCOL_ADDRESSES.fundingRoundManager,
    abi: FUNDING_ROUND_MANAGER_ABI,
    functionName: "nextRoundId",
  });
  const count = Number(nextId);
  const rounds: OnChainRound[] = [];
  for (let i = 1; i < count; i++) {
    const r = (await client.readContract({
      address: PROTOCOL_ADDRESSES.fundingRoundManager,
      abi: FUNDING_ROUND_MANAGER_ABI,
      functionName: "getRound",
      args: [BigInt(i)],
    })) as Omit<OnChainRound, "id" | "matchingPoolBalance">;

    let matchingPoolBalance = BigInt(0);
    if (isConfiguredAddress(PROTOCOL_ADDRESSES.matchingVault)) {
      matchingPoolBalance = (await client.readContract({
        address: PROTOCOL_ADDRESSES.matchingVault,
        abi: MATCHING_VAULT_ABI,
        functionName: "getBalance",
        args: [BigInt(i)],
      })) as bigint;
    }

    rounds.push({
      ...r,
      id: BigInt(i),
      matchingPoolBalance,
    });
  }
  return rounds;
}

export async function registerProjectOnChain(
  payoutAddress: `0x${string}`,
  metadataCid: string
): Promise<`0x${string}`> {
  const wallet = getWalletClient();
  const [account] = await wallet.getAddresses();
  if (!account) throw new Error("Connect your MetaMask wallet first");
  return wallet.writeContract({
    account,
    address: PROTOCOL_ADDRESSES.projectRegistry,
    abi: PROJECT_REGISTRY_ABI,
    functionName: "registerProject",
    args: [payoutAddress, metadataCid],
  });
}

export async function donateOnChain(
  roundId: bigint,
  projectId: bigint,
  amountTokens: string,
  identityNullifier: `0x${string}`
): Promise<`0x${string}`> {
  const wallet = getWalletClient();
  const publicClient = getPublicClient();
  const [account] = await wallet.getAddresses();
  if (!account) throw new Error("Connect your MetaMask wallet first");

  const amountWei = parseUnits(amountTokens, 18);

  const approveHash = await wallet.writeContract({
    account,
    address: PROTOCOL_ADDRESSES.testToken,
    abi: TEST_TOKEN_ABI,
    functionName: "approve",
    args: [PROTOCOL_ADDRESSES.donationManager, amountWei],
  });
  await publicClient.waitForTransactionReceipt({ hash: approveHash });

  return wallet.writeContract({
    account,
    address: PROTOCOL_ADDRESSES.donationManager,
    abi: DONATION_MANAGER_ABI,
    functionName: "donate",
    args: [roundId, projectId, amountWei, identityNullifier, "0x"],
  });
}

export async function claimPayoutOnChain(
  roundId: bigint,
  projectId: bigint,
  payoutAddress: `0x${string}`,
  directAmountTokens: string,
  matchingAmountTokens: string,
  proof: `0x${string}`[]
): Promise<`0x${string}`> {
  const wallet = getWalletClient();
  const [account] = await wallet.getAddresses();
  if (!account) throw new Error("Connect your MetaMask wallet first");

  return wallet.writeContract({
    account,
    address: PROTOCOL_ADDRESSES.distributionManager,
    abi: DISTRIBUTION_MANAGER_ABI,
    functionName: "claimPayout",
    args: [
      roundId,
      projectId,
      payoutAddress,
      parseUnits(directAmountTokens, 18),
      parseUnits(matchingAmountTokens, 18),
      proof,
    ],
  });
}

export function formatWad(value: bigint): string {
  return Number(formatUnits(value, 18)).toLocaleString(undefined, {
    maximumFractionDigits: 2,
  });
}
