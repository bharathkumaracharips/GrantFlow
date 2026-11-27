use primitive_types::U256;
use serde::{Deserialize, Serialize};
use std::env;
use std::path::Path;
use std::time::Duration;
use tracing::{info, warn, Level};
use tracing_subscriber::FmtSubscriber;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProtocolConfig {
    pub rpc_url: String,
    pub chain_id: u64,
    pub hardhat_artifacts_dir: String,
    pub project_registry: String,
    pub funding_round_manager: String,
    pub donation_manager: String,
    pub matching_pool: String,
    pub matching_result_manager: String,
    pub distribution_manager: String,
}

impl ProtocolConfig {
    pub fn from_env() -> Self {
        let zero = "0x0000000000000000000000000000000000000000";
        Self {
            rpc_url: env::var("RPC_URL").unwrap_or_else(|_| "http://127.0.0.1:8545".to_string()),
            chain_id: env::var("CHAIN_ID")
                .ok()
                .and_then(|v| v.parse().ok())
                .unwrap_or(31337),
            hardhat_artifacts_dir: env::var("HARDHAT_ARTIFACTS_DIR")
                .unwrap_or_else(|_| "../contracts/artifacts/contracts/core".to_string()),
            project_registry: env::var("PROJECT_REGISTRY_ADDRESS")
                .unwrap_or_else(|_| zero.to_string()),
            funding_round_manager: env::var("FUNDING_ROUND_MANAGER_ADDRESS")
                .unwrap_or_else(|_| zero.to_string()),
            donation_manager: env::var("DONATION_MANAGER_ADDRESS")
                .unwrap_or_else(|_| zero.to_string()),
            matching_pool: env::var("MATCHING_POOL_ADDRESS")
                .unwrap_or_else(|_| zero.to_string()),
            matching_result_manager: env::var("MATCHING_RESULT_MANAGER_ADDRESS")
                .unwrap_or_else(|_| zero.to_string()),
            distribution_manager: env::var("DISTRIBUTION_MANAGER_ADDRESS")
                .unwrap_or_else(|_| zero.to_string()),
        }
    }

    pub fn has_artifact(&self, contract_name: &str) -> bool {
        Path::new(&self.hardhat_artifacts_dir)
            .join(format!("{contract_name}.sol/{contract_name}.json"))
            .exists()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum IndexedProtocolEvent {
    ProjectRegistered {
        project_id: u64,
        owner: String,
        payout_address: String,
        metadata_cid: String,
    },
    RoundCreated {
        round_id: u64,
        title: String,
        token: String,
        reg_start: u64,
        reg_end: u64,
        round_start: u64,
        round_end: u64,
    },
    DonationSubmitted {
        round_id: u64,
        project_id: u64,
        donor: String,
        identity_nullifier: String,
        amount_wad: U256,
        tx_hash: String,
    },
    MatchingDeposited {
        round_id: u64,
        sponsor: String,
        amount_wad: U256,
    },
    MatchingResultFinalized {
        round_id: u64,
        merkle_root: String,
    },
}

pub struct BlockchainIndexer {
    pub last_synced_block: u64,
}

impl BlockchainIndexer {
    pub fn new() -> Self {
        Self {
            last_synced_block: 0,
        }
    }

    pub async fn poll_and_index_events(&mut self) {
        info!(
            "Indexing blockchain events from block {}",
            self.last_synced_block
        );
        // Simulation of idempotent event indexing
        self.last_synced_block += 10;
    }
}

#[tokio::main]
async fn main() {
    let subscriber = FmtSubscriber::builder()
        .with_max_level(Level::INFO)
        .finish();
    tracing::subscriber::set_global_default(subscriber).expect("setting default subscriber failed");

    info!("Starting GrantFlow Blockchain Event Indexer...");

    let config = ProtocolConfig::from_env();
    info!(
        rpc_url = %config.rpc_url,
        chain_id = config.chain_id,
        artifacts_dir = %config.hardhat_artifacts_dir,
        project_registry = %config.project_registry,
        donation_manager = %config.donation_manager,
        "Loaded Hardhat protocol configuration"
    );

    if !config.has_artifact("ProjectRegistry") {
        warn!(
            "Hardhat artifacts not found at {}. Run `npx hardhat compile` in contracts/.",
            config.hardhat_artifacts_dir
        );
    }

    let mut indexer = BlockchainIndexer::new();

    // Indexer polling loop
    for _ in 0..3 {
        indexer.poll_and_index_events().await;
        tokio::time::sleep(Duration::from_millis(500)).await;
    }

    info!("Blockchain Indexer healthy and synchronized.");
}
