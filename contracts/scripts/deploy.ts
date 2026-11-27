import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { network } from "hardhat";
import GrantFlowModule from "../ignition/modules/GrantFlow.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contractsRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(contractsRoot, "..");

const { ignition, viem } = await network.connect();
const publicClient = await viem.getPublicClient();
const [deployer] = await viem.getWalletClients();
const chainId = await publicClient.getChainId();

console.log(`Deploying GrantFlow protocol on chain ${chainId} with account: ${deployer.account.address}`);

const deployed = await ignition.deploy(GrantFlowModule);

const rpcUrl = chainId === 31338 || chainId === 31337 ? "http://127.0.0.1:8545" : (process.env.SEPOLIA_RPC_URL ?? "http://127.0.0.1:8545");

const frontendEnv = [
  `NEXT_PUBLIC_RPC_URL=${rpcUrl}`,
  `NEXT_PUBLIC_CHAIN_ID=${chainId}`,
  `NEXT_PUBLIC_PROJECT_REGISTRY_ADDRESS=${deployed.projectRegistry.address}`,
  `NEXT_PUBLIC_FUNDING_ROUND_MANAGER_ADDRESS=${deployed.fundingRoundManager.address}`,
  `NEXT_PUBLIC_DONATION_MANAGER_ADDRESS=${deployed.donationManager.address}`,
  `NEXT_PUBLIC_DONATION_VAULT_ADDRESS=${deployed.donationVault.address}`,
  `NEXT_PUBLIC_MATCHING_POOL_ADDRESS=${deployed.matchingPool.address}`,
  `NEXT_PUBLIC_MATCHING_VAULT_ADDRESS=${deployed.matchingVault.address}`,
  `NEXT_PUBLIC_MATCHING_RESULT_MANAGER_ADDRESS=${deployed.matchingResultManager.address}`,
  `NEXT_PUBLIC_DISTRIBUTION_MANAGER_ADDRESS=${deployed.distributionManager.address}`,
  `NEXT_PUBLIC_TEST_TOKEN_ADDRESS=${deployed.token.address}`,
  `NEXT_PUBLIC_IDENTITY_VERIFIER_ADDRESS=${deployed.identityVerifier.address}`,
  "",
].join("\n");

const backendEnv = [
  `RPC_URL=${rpcUrl}`,
  `CHAIN_ID=${chainId}`,
  `HARDHAT_ARTIFACTS_DIR=../contracts/artifacts/contracts/core`,
  `PROJECT_REGISTRY_ADDRESS=${deployed.projectRegistry.address}`,
  `FUNDING_ROUND_MANAGER_ADDRESS=${deployed.fundingRoundManager.address}`,
  `DONATION_MANAGER_ADDRESS=${deployed.donationManager.address}`,
  `DONATION_VAULT_ADDRESS=${deployed.donationVault.address}`,
  `MATCHING_POOL_ADDRESS=${deployed.matchingPool.address}`,
  `MATCHING_VAULT_ADDRESS=${deployed.matchingVault.address}`,
  `MATCHING_RESULT_MANAGER_ADDRESS=${deployed.matchingResultManager.address}`,
  `DISTRIBUTION_MANAGER_ADDRESS=${deployed.distributionManager.address}`,
  `TEST_TOKEN_ADDRESS=${deployed.token.address}`,
  `IDENTITY_VERIFIER_ADDRESS=${deployed.identityVerifier.address}`,
  "",
].join("\n");

fs.writeFileSync(path.join(repoRoot, "frontend", ".env.local"), frontendEnv, "utf8");
fs.writeFileSync(path.join(repoRoot, "backend", ".env"), backendEnv, "utf8");

console.log("\n=== GrantFlow Deployed Addresses ===");
console.log(frontendEnv);
console.log("Wrote frontend/.env.local and backend/.env");
