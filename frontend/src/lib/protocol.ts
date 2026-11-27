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
  DONATION_VAULT_ABI,
  DISTRIBUTION_MANAGER_ABI,
  FUNDING_ROUND_MANAGER_ABI,
  HARDHAT_CHAIN_ID,
  HARDHAT_RPC_URL,
  MATCHING_POOL_ABI,
  MATCHING_RESULT_MANAGER_ABI,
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
  const eth = (
    window as unknown as { ethereum?: Parameters<typeof custom>[0] }
  )?.ethereum;
  if (typeof window === "undefined" || !eth) {
    throw new Error("MetaMask is not installed");
  }
  return createWalletClient({
    chain: hardhatLocalChain,
    transport: custom(eth),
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

const MAX_TX_GAS = BigInt(15_000_000);

async function writeWithSafeGas(params: {
  address: `0x${string}`;
  abi: readonly unknown[];
  functionName: string;
  args: readonly unknown[];
  value?: bigint;
}): Promise<`0x${string}`> {
  const wallet = getWalletClient();
  const publicClient = getPublicClient();
  const [account] = await wallet.getAddresses();
  if (!account) throw new Error("Connect your MetaMask wallet first");

  const estimated = await publicClient.estimateContractGas({
    account,
    address: params.address,
    abi: params.abi,
    functionName: params.functionName,
    args: params.args,
    ...(params.value !== undefined ? { value: params.value } : {}),
  } as never);

  const buffered = (estimated * BigInt(120)) / BigInt(100);
  const gas = buffered > MAX_TX_GAS ? MAX_TX_GAS : buffered;

  const hash = await wallet.writeContract({
    account,
    address: params.address,
    abi: params.abi,
    functionName: params.functionName,
    args: params.args,
    ...(params.value !== undefined ? { value: params.value } : {}),
    gas,
  } as never);
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}

export async function registerProjectOnChain(
  payoutAddress: `0x${string}`,
  metadataCid: string
): Promise<`0x${string}`> {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.projectRegistry,
    abi: PROJECT_REGISTRY_ABI,
    functionName: "registerProject",
    args: [payoutAddress, metadataCid],
  });
}

export async function approveProjectOnChain(
  projectId: bigint
): Promise<`0x${string}`> {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.projectRegistry,
    abi: PROJECT_REGISTRY_ABI,
    functionName: "setProjectStatus",
    args: [projectId, 2],
  });
}

export interface CreateRoundParams {
  title: string;
  token: `0x${string}`;
  regStart: bigint;
  regEnd: bigint;
  roundStart: bigint;
  roundEnd: bigint;
  minDonationTokens: string;
  maxDonationTokens: string;
  maxMatchingCapBps: bigint;
}

export async function createRoundOnChain(
  params: CreateRoundParams
): Promise<`0x${string}`> {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.fundingRoundManager,
    abi: FUNDING_ROUND_MANAGER_ABI,
    functionName: "createRound",
    args: [
      params.title,
      params.token,
      params.regStart,
      params.regEnd,
      params.roundStart,
      params.roundEnd,
      parseUnits(params.minDonationTokens, 18),
      parseUnits(params.maxDonationTokens, 18),
      params.maxMatchingCapBps,
    ],
  });
}

export async function enrollProjectOnChain(
  roundId: bigint,
  projectId: bigint
): Promise<`0x${string}`> {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.fundingRoundManager,
    abi: FUNDING_ROUND_MANAGER_ABI,
    functionName: "enrollProject",
    args: [roundId, projectId],
  });
}

export async function advanceTimeToRoundStart(roundId: bigint): Promise<void> {
  const client = getPublicClient();
  const round = (await client.readContract({
    address: PROTOCOL_ADDRESSES.fundingRoundManager,
    abi: FUNDING_ROUND_MANAGER_ABI,
    functionName: "getRound",
    args: [roundId],
  })) as { roundStartTime: bigint };

  const block = await client.getBlock();
  if (block.timestamp < round.roundStartTime) {
    const target = Number(round.roundStartTime) + 1;
    await client.request({
      method: "evm_setNextBlockTimestamp" as never,
      params: [target] as never,
    });
    await client.request({
      method: "evm_mine" as never,
      params: [] as never,
    });
  }
}

export async function setRoundStateOnChain(
  roundId: bigint,
  state: number
): Promise<`0x${string}`> {
  const hash = await writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.fundingRoundManager,
    abi: FUNDING_ROUND_MANAGER_ABI,
    functionName: "setRoundState",
    args: [roundId, state],
  });
  if (state === 2) {
    await advanceTimeToRoundStart(roundId);
  }
  return hash;
}

export async function donateOnChain(
  roundId: bigint,
  projectId: bigint,
  amountTokens: string,
  identityNullifier: `0x${string}`
): Promise<`0x${string}`> {
  const amountWei = parseUnits(amountTokens, 18);

  await writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.testToken,
    abi: TEST_TOKEN_ABI,
    functionName: "approve",
    args: [PROTOCOL_ADDRESSES.donationManager, amountWei],
  });

  return writeWithSafeGas({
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
  return writeWithSafeGas({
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

export async function fetchEthBalance(
  account: `0x${string}`
): Promise<bigint> {
  const client = getPublicClient();
  return client.getBalance({ address: account });
}

export interface WalletRoles {
  address: `0x${string}`;
  isRegistryAdmin: boolean;
  isReviewer: boolean;
  isRoundAdmin: boolean;
  isRoundOperator: boolean;
  isResultAdmin: boolean;
  isAdmin: boolean;
  labels: string[];
}

export async function fetchWalletRoles(
  account: `0x${string}`
): Promise<WalletRoles> {
  const client = getPublicClient();
  const [
    registryAdmin,
    isReviewer,
    roundAdmin,
    isRoundOperator,
    resultAdmin,
  ] = await Promise.all([
    isConfiguredAddress(PROTOCOL_ADDRESSES.projectRegistry)
      ? (client.readContract({
          address: PROTOCOL_ADDRESSES.projectRegistry,
          abi: PROJECT_REGISTRY_ABI,
          functionName: "admin",
        }) as Promise<`0x${string}`>)
      : Promise.resolve(ZERO_ADDRESS as `0x${string}`),
    isConfiguredAddress(PROTOCOL_ADDRESSES.projectRegistry)
      ? (client.readContract({
          address: PROTOCOL_ADDRESSES.projectRegistry,
          abi: PROJECT_REGISTRY_ABI,
          functionName: "reviewers",
          args: [account],
        }) as Promise<boolean>)
      : Promise.resolve(false),
    isConfiguredAddress(PROTOCOL_ADDRESSES.fundingRoundManager)
      ? (client.readContract({
          address: PROTOCOL_ADDRESSES.fundingRoundManager,
          abi: FUNDING_ROUND_MANAGER_ABI,
          functionName: "admin",
        }) as Promise<`0x${string}`>)
      : Promise.resolve(ZERO_ADDRESS as `0x${string}`),
    isConfiguredAddress(PROTOCOL_ADDRESSES.fundingRoundManager)
      ? (client.readContract({
          address: PROTOCOL_ADDRESSES.fundingRoundManager,
          abi: FUNDING_ROUND_MANAGER_ABI,
          functionName: "roundOperators",
          args: [account],
        }) as Promise<boolean>)
      : Promise.resolve(false),
    isConfiguredAddress(PROTOCOL_ADDRESSES.matchingResultManager)
      ? (client.readContract({
          address: PROTOCOL_ADDRESSES.matchingResultManager,
          abi: MATCHING_RESULT_MANAGER_ABI,
          functionName: "admin",
        }) as Promise<`0x${string}`>)
      : Promise.resolve(ZERO_ADDRESS as `0x${string}`),
  ]);

  const lower = account.toLowerCase();
  const isRegistryAdmin = registryAdmin.toLowerCase() === lower;
  const isRoundAdmin = roundAdmin.toLowerCase() === lower;
  const isResultAdmin = resultAdmin.toLowerCase() === lower;
  const isAdmin = isRegistryAdmin || isRoundAdmin || isResultAdmin;

  const labels: string[] = [];
  if (isAdmin) labels.push("Admin");
  if (isReviewer) labels.push("Reviewer");
  if (isRoundOperator) labels.push("Operator");
  if (labels.length === 0) labels.push("Member");

  return {
    address: account,
    isRegistryAdmin,
    isReviewer,
    isRoundAdmin,
    isRoundOperator,
    isResultAdmin,
    isAdmin,
    labels,
  };
}

export async function setReviewerOnChain(
  reviewer: `0x${string}`,
  allowed: boolean
): Promise<`0x${string}`> {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.projectRegistry,
    abi: PROJECT_REGISTRY_ABI,
    functionName: "setReviewer",
    args: [reviewer, allowed],
  });
}

export async function setRoundOperatorOnChain(
  operator: `0x${string}`,
  allowed: boolean
): Promise<`0x${string}`> {
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.fundingRoundManager,
    abi: FUNDING_ROUND_MANAGER_ABI,
    functionName: "setRoundOperator",
    args: [operator, allowed],
  });
}

export async function fetchTokenBalance(
  account: `0x${string}`
): Promise<bigint> {
  if (!isConfiguredAddress(PROTOCOL_ADDRESSES.testToken)) return BigInt(0);
  const client = getPublicClient();
  return (await client.readContract({
    address: PROTOCOL_ADDRESSES.testToken,
    abi: TEST_TOKEN_ABI,
    functionName: "balanceOf",
    args: [account],
  })) as bigint;
}

export async function mintTestTokens(amountTokens: string): Promise<`0x${string}`> {
  const wallet = getWalletClient();
  const [account] = await wallet.getAddresses();
  if (!account) throw new Error("Connect your MetaMask wallet first");
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.testToken,
    abi: TEST_TOKEN_ABI,
    functionName: "mint",
    args: [account, parseUnits(amountTokens, 18)],
  });
}

export interface ProjectRoundStats {
  donationTotal: bigint;
  donorCount: bigint;
  vaultBalance: bigint;
  enrolled: boolean;
  claimed: boolean;
}

export async function fetchProjectRoundStats(
  roundId: bigint,
  projectId: bigint
): Promise<ProjectRoundStats> {
  const client = getPublicClient();
  const [donationTotal, donorCount, vaultBalance, enrolled, claimed] =
    await Promise.all([
      client.readContract({
        address: PROTOCOL_ADDRESSES.donationManager,
        abi: DONATION_MANAGER_ABI,
        functionName: "getDonationTotal",
        args: [roundId, projectId],
      }) as Promise<bigint>,
      client.readContract({
        address: PROTOCOL_ADDRESSES.donationManager,
        abi: DONATION_MANAGER_ABI,
        functionName: "getDonorCount",
        args: [roundId, projectId],
      }) as Promise<bigint>,
      client.readContract({
        address: PROTOCOL_ADDRESSES.donationVault,
        abi: DONATION_VAULT_ABI,
        functionName: "getProjectDonationBalance",
        args: [roundId, projectId],
      }) as Promise<bigint>,
      client.readContract({
        address: PROTOCOL_ADDRESSES.fundingRoundManager,
        abi: FUNDING_ROUND_MANAGER_ABI,
        functionName: "isProjectEnrolled",
        args: [roundId, projectId],
      }) as Promise<boolean>,
      client.readContract({
        address: PROTOCOL_ADDRESSES.distributionManager,
        abi: DISTRIBUTION_MANAGER_ABI,
        functionName: "hasClaimed",
        args: [roundId, projectId],
      }) as Promise<boolean>,
    ]);
  return { donationTotal, donorCount, vaultBalance, enrolled, claimed };
}

export async function depositMatchingFundsOnChain(
  roundId: bigint,
  tokenAddress: `0x${string}`,
  amountTokens: string
): Promise<`0x${string}`> {
  const amountWei = parseUnits(amountTokens, 18);
  await writeWithSafeGas({
    address: tokenAddress,
    abi: TEST_TOKEN_ABI,
    functionName: "approve",
    args: [PROTOCOL_ADDRESSES.matchingPool, amountWei],
  });
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.matchingPool,
    abi: MATCHING_POOL_ABI,
    functionName: "depositMatchingFunds",
    args: [roundId, amountWei],
  });
}

export interface RoundCommitment {
  merkleRoot: `0x${string}`;
  inputSnapshotHash: `0x${string}`;
  publisher: `0x${string}`;
  bondAmount: bigint;
  challengeDeadline: bigint;
  challenged: boolean;
  finalized: boolean;
}

export async function fetchRoundCommitment(
  roundId: bigint
): Promise<RoundCommitment | null> {
  if (!isConfiguredAddress(PROTOCOL_ADDRESSES.matchingResultManager)) return null;
  const client = getPublicClient();
  return (await client.readContract({
    address: PROTOCOL_ADDRESSES.matchingResultManager,
    abi: MATCHING_RESULT_MANAGER_ABI,
    functionName: "getCommitment",
    args: [roundId],
  })) as RoundCommitment;
}

export async function submitMatchingResultOnChain(
  roundId: bigint,
  merkleRoot: `0x${string}`,
  snapshotHash: `0x${string}`
): Promise<`0x${string}`> {
  const client = getPublicClient();
  const [round, block, bond] = await Promise.all([
    client.readContract({
      address: PROTOCOL_ADDRESSES.fundingRoundManager,
      abi: FUNDING_ROUND_MANAGER_ABI,
      functionName: "getRound",
      args: [roundId],
    }) as Promise<{ roundEndTime: bigint }>,
    client.getBlock(),
    client.readContract({
      address: PROTOCOL_ADDRESSES.matchingResultManager,
      abi: MATCHING_RESULT_MANAGER_ABI,
      functionName: "publisherBondAmount",
    }) as Promise<bigint>,
  ]);

  if (block.timestamp <= round.roundEndTime) {
    await client.request({
      method: "evm_setNextBlockTimestamp" as never,
      params: [Number(round.roundEndTime) + 1] as never,
    });
    await client.request({
      method: "evm_mine" as never,
      params: [] as never,
    });
  }

  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.matchingResultManager,
    abi: MATCHING_RESULT_MANAGER_ABI,
    functionName: "submitMatchingResult",
    args: [roundId, merkleRoot, snapshotHash],
    value: bond,
  });
}

export async function finalizeMatchingResultOnChain(
  roundId: bigint
): Promise<`0x${string}`> {
  const client = getPublicClient();
  const commitment = await fetchRoundCommitment(roundId);
  if (commitment) {
    const block = await client.getBlock();
    if (block.timestamp < commitment.challengeDeadline) {
      await client.request({
        method: "evm_setNextBlockTimestamp" as never,
        params: [Number(commitment.challengeDeadline) + 1] as never,
      });
      await client.request({
        method: "evm_mine" as never,
        params: [] as never,
      });
    }
  }
  return writeWithSafeGas({
    address: PROTOCOL_ADDRESSES.matchingResultManager,
    abi: MATCHING_RESULT_MANAGER_ABI,
    functionName: "finalizeResult",
    args: [roundId],
  });
}
