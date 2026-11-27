"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { HARDHAT_CHAIN_ID, HARDHAT_RPC_URL } from "@/lib/contracts";
import { fetchWalletRoles, WalletRoles } from "@/lib/protocol";

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

interface AuthContextValue {
  account: `0x${string}` | null;
  chainId: number | null;
  roles: WalletRoles | null;
  isAuthenticated: boolean;
  connecting: boolean;
  signingIn: boolean;
  connect: () => Promise<void>;
  signIn: () => Promise<void>;
  signOut: () => void;
  switchToHardhat: () => Promise<void>;
  refreshRoles: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_KEY_PREFIX = "grantflow_auth_";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<`0x${string}` | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [roles, setRoles] = useState<WalletRoles | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const loadRolesFor = useCallback(async (addr: `0x${string}` | null) => {
    if (!addr) {
      setRoles(null);
      setIsAuthenticated(false);
      return;
    }
    const stored = sessionStorage.getItem(`${SESSION_KEY_PREFIX}${addr.toLowerCase()}`);
    setIsAuthenticated(Boolean(stored));
    try {
      const r = await fetchWalletRoles(addr);
      setRoles(r);
    } catch {
      setRoles({
        address: addr,
        isRegistryAdmin: false,
        isReviewer: false,
        isRoundAdmin: false,
        isRoundOperator: false,
        isResultAdmin: false,
        isAdmin: false,
        labels: ["Member"],
      });
    }
  }, []);

  const refreshRoles = useCallback(async () => {
    await loadRolesFor(account);
  }, [account, loadRolesFor]);

  useEffect(() => {
    const eth = (window as unknown as { ethereum?: EthereumProvider }).ethereum;
    if (!eth) return;

    const syncState = async () => {
      try {
        const accounts = (await eth.request({ method: "eth_accounts" })) as string[];
        const hexChainId = (await eth.request({ method: "eth_chainId" })) as string;
        const addr = (accounts[0] as `0x${string}` | undefined) ?? null;
        setAccount(addr);
        setChainId(parseInt(hexChainId, 16));
        await loadRolesFor(addr);
      } catch {
        // Ignore initial probe errors
      }
    };

    const handleAccountsChanged = (accounts: unknown) => {
      const list = Array.isArray(accounts) ? (accounts as string[]) : [];
      const addr = (list[0] as `0x${string}` | undefined) ?? null;
      setAccount(addr);
      loadRolesFor(addr);
    };

    const handleChainChanged = (hexChainId: unknown) => {
      if (typeof hexChainId === "string") {
        setChainId(parseInt(hexChainId, 16));
        loadRolesFor(account);
      }
    };

    syncState();
    eth.on?.("accountsChanged", handleAccountsChanged);
    eth.on?.("chainChanged", handleChainChanged);

    return () => {
      eth.removeListener?.("accountsChanged", handleAccountsChanged);
      eth.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [account, loadRolesFor]);

  const switchToHardhat = useCallback(async () => {
    const eth = (window as unknown as { ethereum?: EthereumProvider }).ethereum;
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
  }, []);

  const connect = useCallback(async () => {
    const eth = (window as unknown as { ethereum?: EthereumProvider }).ethereum;
    if (!eth) {
      window.open("https://metamask.io/download/", "_blank", "noopener,noreferrer");
      return;
    }
    setConnecting(true);
    try {
      const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
      const hexChainId = (await eth.request({ method: "eth_chainId" })) as string;
      const currentChain = parseInt(hexChainId, 16);
      const addr = (accounts[0] as `0x${string}` | undefined) ?? null;
      setAccount(addr);
      setChainId(currentChain);
      if (currentChain !== HARDHAT_CHAIN_ID) {
        await switchToHardhat();
      }
      await loadRolesFor(addr);
    } finally {
      setConnecting(false);
    }
  }, [loadRolesFor, switchToHardhat]);

  const signIn = useCallback(async () => {
    const eth = (window as unknown as { ethereum?: EthereumProvider }).ethereum;
    if (!eth || !account) return;
    setSigningIn(true);
    try {
      const message = [
        "Sign in to GrantFlow Protocol",
        `Address: ${account}`,
        `Chain ID: ${HARDHAT_CHAIN_ID}`,
        `Issued At: ${new Date().toISOString()}`,
      ].join("\n");
      const signature = (await eth.request({
        method: "personal_sign",
        params: [message, account],
      })) as string;
      sessionStorage.setItem(
        `${SESSION_KEY_PREFIX}${account.toLowerCase()}`,
        signature
      );
      setIsAuthenticated(true);
    } finally {
      setSigningIn(false);
    }
  }, [account]);

  const signOut = useCallback(() => {
    if (account) {
      sessionStorage.removeItem(`${SESSION_KEY_PREFIX}${account.toLowerCase()}`);
    }
    setIsAuthenticated(false);
  }, [account]);

  return (
    <AuthContext.Provider
      value={{
        account,
        chainId,
        roles,
        isAuthenticated,
        connecting,
        signingIn,
        connect,
        signIn,
        signOut,
        switchToHardhat,
        refreshRoles,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
