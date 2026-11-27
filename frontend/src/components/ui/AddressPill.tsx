"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function AddressPill({
  address,
  className = "",
}: {
  address: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={address}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F3F2EE] hover:bg-zinc-200/80 border border-zinc-200 text-zinc-700 font-mono text-xs transition-colors ${className}`}
    >
      <span>
        {address.slice(0, 6)}...{address.slice(-4)}
      </span>
      {copied ? (
        <Check className="w-3 h-3 text-emerald-700" />
      ) : (
        <Copy className="w-3 h-3 text-zinc-400" />
      )}
    </button>
  );
}
