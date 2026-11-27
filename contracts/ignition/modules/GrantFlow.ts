import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const TWO_DAYS_SECONDS = 2n * 24n * 60n * 60n;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export default buildModule("GrantFlowModule", (m) => {
  const deployer = m.getAccount(0);

  // 1. Test Payment Token
  const token = m.contract("TestToken", ["USDC Mock", "USDC", 18]);

  // 2. Registries & Lifecycle Managers
  const projectRegistry = m.contract("ProjectRegistry", [deployer]);
  const fundingRoundManager = m.contract("FundingRoundManager", [
    deployer,
    projectRegistry,
  ]);

  // 3. Vaults & Identity
  const matchingVault = m.contract("MatchingVault", [deployer]);
  const matchingPool = m.contract("MatchingPool", [
    deployer,
    matchingVault,
    fundingRoundManager,
  ]);
  const donationVault = m.contract("DonationVault", [deployer]);
  const identityVerifier = m.contract("IdentityVerifier", [
    deployer,
    ZERO_ADDRESS,
    0n,
  ]);
  const donationManager = m.contract("DonationManager", [
    deployer,
    donationVault,
    fundingRoundManager,
    identityVerifier,
  ]);

  // 4. Optimistic Matching Result & Distribution Managers
  const matchingResultManager = m.contract("MatchingResultManager", [
    deployer,
    fundingRoundManager,
  ]);
  const distributionManager = m.contract("DistributionManager", [
    deployer,
    matchingResultManager,
    donationVault,
    matchingVault,
    fundingRoundManager,
    projectRegistry,
  ]);

  // 5. Wire Vault Access Permissions
  m.call(matchingVault, "setAuthorizedControllers", [
    matchingPool,
    distributionManager,
  ]);
  m.call(donationVault, "setControllers", [
    donationManager,
    distributionManager,
  ]);

  // 6. Governance & Review / Dispute Modules
  const governanceTimelock = m.contract("GovernanceTimelock", [
    deployer,
    TWO_DAYS_SECONDS,
  ]);
  const fundingGovernor = m.contract("FundingGovernor", [governanceTimelock]);
  const projectReviewManager = m.contract("ProjectReviewManager", [
    deployer,
    projectRegistry,
  ]);
  const disputeManager = m.contract("DisputeManager", [
    deployer,
    projectRegistry,
  ]);

  m.call(projectRegistry, "setReviewer", [projectReviewManager, true]);

  return {
    token,
    projectRegistry,
    fundingRoundManager,
    matchingVault,
    matchingPool,
    donationVault,
    identityVerifier,
    donationManager,
    matchingResultManager,
    distributionManager,
    governanceTimelock,
    fundingGovernor,
    projectReviewManager,
    disputeManager,
  };
});
