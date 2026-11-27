export * from "./abis.generated";

export const HARDHAT_CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 31337);
export const HARDHAT_RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;

export const PROTOCOL_ADDRESSES = {
  projectRegistry: (process.env.NEXT_PUBLIC_PROJECT_REGISTRY_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  fundingRoundManager: (process.env.NEXT_PUBLIC_FUNDING_ROUND_MANAGER_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  donationManager: (process.env.NEXT_PUBLIC_DONATION_MANAGER_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  donationVault: (process.env.NEXT_PUBLIC_DONATION_VAULT_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  matchingPool: (process.env.NEXT_PUBLIC_MATCHING_POOL_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  matchingVault: (process.env.NEXT_PUBLIC_MATCHING_VAULT_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  matchingResultManager: (process.env.NEXT_PUBLIC_MATCHING_RESULT_MANAGER_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  distributionManager: (process.env.NEXT_PUBLIC_DISTRIBUTION_MANAGER_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  testToken: (process.env.NEXT_PUBLIC_TEST_TOKEN_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
  identityVerifier: (process.env.NEXT_PUBLIC_IDENTITY_VERIFIER_ADDRESS || ZERO_ADDRESS) as `0x${string}`,
};
