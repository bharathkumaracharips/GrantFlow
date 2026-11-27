import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

const LOCAL_MNEMONIC =
  process.env.HARDHAT_MNEMONIC ??
  "awkward this analyst broken today dust ostrich grab slogan poet extend rather";

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.24",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
        },
      },
      production: {
        version: "0.8.24",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
        },
      },
    },
  },
  networks: {
    node: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 31338,
      accounts: {
        mnemonic: LOCAL_MNEMONIC,
      },
    },
    default: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 31338,
      accounts: {
        mnemonic: LOCAL_MNEMONIC,
      },
    },
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 31338,
      accounts: {
        mnemonic: LOCAL_MNEMONIC,
      },
    },
    hardhatOp: {
      type: "edr-simulated",
      chainType: "op",
    },
    localhost: {
      type: "http",
      chainType: "l1",
      url: "http://127.0.0.1:8545",
      chainId: 31338,
    },
    sepolia: {
      type: "http",
      chainType: "l1",
      url: configVariable("SEPOLIA_RPC_URL"),
      accounts: [configVariable("SEPOLIA_PRIVATE_KEY")],
    },
  },
});
