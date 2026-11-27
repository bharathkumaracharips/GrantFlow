# GrantFlow

An enterprise-grade, round-based, Sybil-resistant Quadratic Funding protocol built for EVM-compatible blockchains. The platform implements capital-constrained Quadratic Voting / Quadratic Funding (CLR) with off-chain deterministic calculation, optimistic Merkle tree dispute windows, and decentralized community governance.

---

## Architecture Overview

```mermaid
flowchart TD
    subgraph "Off-Chain Services"
        FE["Next.js Web Application"]
        CalcEngine["Rust Matching Engine (Deterministic QF)"]
        Indexer["Rust Blockchain Indexer"]
        Passport["Gitcoin Passport / EAS Attestations"]
        DB[("PostgreSQL 16")]
    end

    subgraph "On-Chain Protocol (EVM)"
        Registry["ProjectRegistry.sol"]
        RoundMgr["FundingRoundManager.sol"]
        DonationVault["DonationVault.sol"]
        DonationMgr["DonationManager.sol"]
        MatchingVault["MatchingVault.sol"]
        MatchingPool["MatchingPool.sol"]
        ResultMgr["MatchingResultManager.sol"]
        DistMgr["DistributionManager.sol"]
        Governor["FundingGovernor & Timelock"]
    end

    FE -->|Register Project| Registry
    Passport -.->|Verify Identity Nullifier| FE
    FE -->|Donate Tokens| DonationMgr
    DonationMgr -->|Custody Direct Contributions| DonationVault
    MatchingPool -->|Custody Matching Capital| MatchingVault

    Indexer -->|Ingest State Events| DB
    CalcEngine -->|Canonical Snapshot| CalcEngine
    CalcEngine -->|Commit Root + Publisher Bond| ResultMgr
    ResultMgr -->|Optimistic Challenge Window| DistMgr
    DistMgr -->|Disburse Direct & Matching Claims| FE
```

---

## Monorepo Directory Layout

```
.
├── contracts/                  # Solidity smart contracts & Hardhat 3 suite
│   ├── contracts/
│   │   ├── core/               # ProjectRegistry, FundingRoundManager, Vaults, MatchingResultManager, etc.
│   │   ├── interfaces/         # Standard contract interfaces
│   │   ├── libraries/          # FixedPointMath, MerkleProofLib, ProtocolConstants, Errors
│   │   └── test/               # Solidity unit & invariant tests (*.t.sol)
│   ├── ignition/modules/       # Hardhat Ignition deployment modules (GrantFlow.ts)
│   ├── scripts/                # Deployment scripts (deploy.ts)
│   └── hardhat.config.ts       # Solidity compiler & network configuration
├── backend/                    # Rust backend workspace
│   ├── services/
│   │   ├── matching-engine/    # Deterministic QF calculation & Merkle tree generation
│   │   ├── api/                # Axum REST API service
│   │   └── indexer/            # Reorganization-safe blockchain event indexer
│   └── migrations/             # PostgreSQL database schema & indices
├── frontend/                   # Next.js 15 App Router web application
│   ├── src/app/                # Landing, Project Discovery, Rounds, Donation, and Dashboard
│   └── src/lib/                # Wagmi / Viem contract clients and ABIs
├── packages/sdk/               # @grantflow/sdk TypeScript client
├── docs/                       # Architectural specifications, threat model, math, and invariants
│   ├── architecture/
│   │   ├── system-overview.md
│   │   ├── threat-model.md
│   │   ├── invariants.md
│   │   └── quadratic-funding-math.md
├── ROADMAP.md                  # Comprehensive 29-phase development tracker
└── .github/workflows/ci.yml    # Continuous integration pipeline
```

---

## Critical Protocol Invariants

1. **Matching Fund Conservation**: $\sum \text{Allocated Matching} \le \text{MatchingVault.balance}$
2. **Direct Donation Conservation**: $\sum \text{Disbursed Donations} \le \text{DonationVault.balanceForRound}$
3. **Sybil Nullifier Aggregation**: For any project $P$ and round $R$, each unique verified human identity nullifier $\mathcal{N}$ contributes at most once towards the quadratic matching calculation:
   $$\text{RawScore}(P) = \left( \sum_{\mathcal{N} \in \mathcal{I}} \sqrt{\sum c_{\mathcal{N}, P}} \right)^2$$
4. **Deterministic Calculation Reproducibility**: Identical contribution snapshots produce bit-for-bit identical Merkle roots across Rust, TypeScript, and EVM reference implementations.
5. **No Double Payout Claims**: Each project payout can be claimed at most once per round through `DistributionManager.sol`.
6. **Optimistic Challenge Window**: Matching funds cannot be claimed before the challenge timelock has elapsed without active dispute.

---

## Getting Started

### 1. Prerequisites
- **Node.js**: v20+ or v24+
- **Rust**: v1.80+ (`cargo`)
- **PostgreSQL**: 16+
- **MetaMask** browser extension

### 2. Smart Contracts (Hardhat)

#### Step A: Install Dependencies & Start a Local Hardhat Node
Open a terminal, install dependencies, and start the local Hardhat JSON-RPC node:
```bash
cd contracts
npm install
npx hardhat node
```
Keep this terminal running. Hardhat starts a local node at `http://127.0.0.1:8545` (Chain ID `31338`) and prints 20 pre-funded test accounts with their **Account (Wallet Address)** and **Private Key**:
```text
Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/

Accounts
========
Account #0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000 ETH)
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
...
```
> **Warning:** These accounts and private keys are publicly known test keys. Never send real funds to them or use them on mainnet.

#### Step B: Compile, Test, and Deploy to Hardhat
In a new terminal:
```bash
cd contracts

# Compile all Solidity contracts
npx hardhat compile

# Run Solidity tests
npx hardhat test

# Deploy the GrantFlow protocol to the running Hardhat node
npx hardhat run scripts/deploy.ts --network localhost
```
`scripts/deploy.ts` deploys all protocol contracts via Ignition (`ignition/modules/GrantFlow.ts`) and prints the `NEXT_PUBLIC_*_ADDRESS` environment variables ready for `frontend/.env.local`.

For Sepolia testnet deployment:
```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat ignition deploy --network sepolia ignition/modules/GrantFlow.ts
```

#### Step C: Connect MetaMask to Hardhat & Import a Wallet
1. Open **MetaMask** and click the **Network selector** (top-left) → **Add a custom network**:
   - **Network Name**: `Hardhat Localhost`
   - **Default RPC URL**: `http://127.0.0.1:8545`
   - **Chain ID**: `31338`
   - **Currency Symbol**: `ETH`
2. Click **Save** and switch MetaMask to **Hardhat Localhost**.
3. Click the **Account selector** → **Add account or hardware wallet** → **Import account**.
4. Paste the **Private Key** of one of the accounts printed by `npx hardhat node` (for example, Account #0: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`) and click **Import**.
5. MetaMask will now show the imported **Wallet Address** (`0xf39Fd6...2266`) funded with `10000 ETH` on the local Hardhat network.

### 3. Rust Backend & Matching Engine
```bash
cd backend
# Run unit tests
cargo test -p matching-engine

# Start REST API service
cargo run -p api

# Start Event Indexer
cargo run -p indexer
```

### 4. Next.js Frontend
Create `frontend/.env.local` with the deployed contract addresses from Step B:
```env
NEXT_PUBLIC_PROJECT_REGISTRY_ADDRESS=0x...
NEXT_PUBLIC_FUNDING_ROUND_MANAGER_ADDRESS=0x...
NEXT_PUBLIC_DONATION_MANAGER_ADDRESS=0x...
NEXT_PUBLIC_DONATION_VAULT_ADDRESS=0x...
NEXT_PUBLIC_MATCHING_POOL_ADDRESS=0x...
NEXT_PUBLIC_MATCHING_VAULT_ADDRESS=0x...
NEXT_PUBLIC_MATCHING_RESULT_MANAGER_ADDRESS=0x...
NEXT_PUBLIC_DISTRIBUTION_MANAGER_ADDRESS=0x...
```

Then install dependencies and start the dev server:
```bash
cd frontend
npm install
npm run dev
# Open http://localhost:3000
```

### 5. TypeScript SDK
```bash
cd packages/sdk
npm install
npm run build
npm test
```

---

## Quadratic Funding Formula Reference

$$\text{Matching Demand}(P) = \left( \sum_{i \in \mathcal{I}_P} \sqrt{c_{i, P}} \right)^2 - \sum_{i \in \mathcal{I}_P} c_{i, P}$$

$$\text{Normalized Allocation}(P) = M_{\text{total}} \times \frac{\text{Matching Demand}(P)}{\sum_{Q \in \mathcal{P}} \text{Matching Demand}(Q)}$$

All arithmetic is evaluated in **18-decimal fixed-point integers (WAD)** with Newton-Raphson Babylonian square root and deterministic remainder dust allocation.

---

## License
MIT
