"use client";

import { useEffect, useState } from "react";
import { HARDHAT_CHAIN_ID, HARDHAT_RPC_URL } from "@/lib/contracts";

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function WalletButton() {
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    const eth = window.ethereum;
    if (!eth) return;

    const syncState = async () => {
      try {
        const accounts = (await eth.request({ method: "eth_accounts" })) as string[];
        const hexChainId = (await eth.request({ method: "eth_chainId" })) as string;
        setAccount(accounts[0] ?? null);
        setChainId(parseInt(hexChainId, 16));
      } catch {
        // Ignore initial probe failures
      }
    };

    const handleAccountsChanged = (accounts: unknown) => {
      const list = Array.isArray(accounts) ? (accounts as string[]) : [];
      setAccount(list[0] ?? null);
    };

    const handleChainChanged = (hexChainId: unknown) => {
      if (typeof hexChainId === "string") {
        setChainId(parseInt(hexChainId, 16));
      }
    };

    syncState();
    eth.on?.("accountsChanged", handleAccountsChanged);
    eth.on?.("chainChanged", handleChainChanged);

    return () => {
      eth.removeListener?.("accountsChanged", handleAccountsChanged);
      eth.removeListener?.("chainChanged", handleChainChanged);
    };
  }, []);

  const switchToHardhat = async () => {
    const eth = window.ethereum;
    if (!eth) return;
    const hexChainId = `0x${HARDHAT_CHAIN_ID.toString(16)}`;
    try {
      await eth.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: hexChainId }],
      });
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 4902) {
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: hexChainId,
              chainName: "Hardhat Localhost",
              rpcUrls: [HARDHAT_RPC_URL],
              nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            },
          ],
        });
      }
    }
  };

  const connect = async () => {
    const eth = window.ethereum;
    if (!eth) {
      window.open("https://metamask.io/download/", "_blank", "noopener,noreferrer");
      return;
    }
    setConnecting(true);
    try {
      const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
      const hexChainId = (await eth.request({ method: "eth_chainId" })) as string;
      const currentChain = parseInt(hexChainId, 16);
      setAccount(accounts[0] ?? null);
      setChainId(currentChain);
      if (currentChain !== HARDHAT_CHAIN_ID) {
        await switchToHardhat();
      }
    } finally {
      setConnecting(false);
    }
  };

  if (account && chainId !== null && chainId !== HARDHAT_CHAIN_ID) {
    return (
      <button
        onClick={switchToHardhat}
        className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition-all"
      >
        Switch to Hardhat ({HARDHAT_CHAIN_ID})
      </button>
    );
  }

  if (account) {
    return (
      <div className="px-4 py-2 rounded-lg bg-gray-900 border border-gray-700 text-emerald-400 text-sm font-mono">
        {shortenAddress(account)}
      </div>
    );
  }

  return (
    <button
      onClick={connect}
      disabled={connecting}
      className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium transition-all shadow-lg shadow-blue-600/20"
    >
      {connecting ? "Connecting..." : "Connect Wallet"}
    </button>
  );
}
