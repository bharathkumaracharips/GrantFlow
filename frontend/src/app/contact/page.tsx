"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bug,
  Check,
  Copy,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

const EMAIL = "bharathkumaracharips@gmail.com";
const LINKEDIN_URL = "https://www.linkedin.com/in/ps-bharath-kumar/";
const GITHUB_URL = "https://github.com/bharathkumaracharips/GrantFlow";

type FeedbackMode = "issue" | "enhancement" | "contact";

function ContactContent() {
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [mode, setMode] = useState<FeedbackMode>("enhancement");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    const m = searchParams.get("mode");
    if (m === "issue" || m === "enhancement" || m === "contact") {
      setMode(m);
    }
  }, [searchParams]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1500);
    notify("info", "Email copied to clipboard", EMAIL);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const senderLine = name.trim() ? `Submitted by: ${name.trim()}\n\n` : "";
    const body = `${senderLine}${details.trim()}`;

    if (mode === "issue" || mode === "enhancement") {
      const label = mode === "issue" ? "bug" : "enhancement";
      const prefix = mode === "issue" ? "[Issue]" : "[Enhancement]";
      const url = `${GITHUB_URL}/issues/new?labels=${encodeURIComponent(
        label
      )}&title=${encodeURIComponent(`${prefix} ${title.trim()}`)}&body=${encodeURIComponent(
        body
      )}`;
      window.open(url, "_blank", "noopener,noreferrer");
      notify(
        "success",
        "Opened GitHub Issue draft",
        "Pre-filled with your details."
      );
    } else {
      const mailto = `mailto:${EMAIL}?subject=${encodeURIComponent(
        `[GrantFlow] ${title.trim()}`
      )}&body=${encodeURIComponent(body)}`;
      window.location.href = mailto;
      notify("success", "Opened email client", EMAIL);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-zinc-200">
        <h1 className="font-serif text-3xl sm:text-4xl text-zinc-900">
          Feedback, Issue Reporting &amp; Contact
        </h1>
        <p className="text-sm text-zinc-600 mt-1">
          Report bugs, suggest protocol or UI enhancements, or reach out directly.
        </p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6 items-start">
        {/* Left: Interactive Feedback Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 p-6 sm:p-8 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-5"
        >
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "issue" as FeedbackMode, label: "Report Issue", icon: Bug },
              {
                id: "enhancement" as FeedbackMode,
                label: "Suggest Review",
                icon: Sparkles,
              },
              {
                id: "contact" as FeedbackMode,
                label: "Direct Message",
                icon: MessageSquare,
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#0F3D3E] text-white border-[#0F3D3E]"
                      : "bg-[#F8F7F4] text-zinc-700 border-zinc-200 hover:bg-zinc-200/70"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              Your Name or Handle (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Alex / @alex_dev"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              {mode === "issue"
                ? "Issue Summary"
                : mode === "enhancement"
                ? "Enhancement / Review Title"
                : "Subject"}
            </label>
            <input
              type="text"
              required
              placeholder={
                mode === "issue"
                  ? "e.g. Donation estimate reverts when..."
                  : mode === "enhancement"
                  ? "e.g. Add CSV export for round Merkle allocations"
                  : "e.g. Architecture walkthrough / Collaboration"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">
              {mode === "issue"
                ? "Steps to Reproduce & Expected Behavior"
                : mode === "enhancement"
                ? "Proposal & Rationale"
                : "Message"}
            </label>
            <textarea
              rows={5}
              required
              placeholder="Share clear context, contract/page affected, or feedback..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:border-[#0F3D3E]"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#0F3D3E] hover:bg-[#134E4F] text-white text-sm font-semibold transition-colors"
          >
            <span>
              {mode === "contact"
                ? "Compose Email"
                : "Open Pre-Filled GitHub Issue"}
            </span>
            <ExternalLink className="w-4 h-4" />
          </button>
        </form>

        {/* Right: Maintainer & Architecture Card */}
        <div className="lg:col-span-2 space-y-5">
          <div className="p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Maintainer
              </div>
              <h2 className="text-lg font-bold text-zinc-900 mt-0.5">
                P S Bharath Kumar
              </h2>
              <p className="text-xs text-zinc-600 mt-1">
                Protocol &amp; Full-Stack Blockchain Engineer
              </p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-zinc-100 text-xs">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F8F7F4] border border-zinc-200/80">
                <a
                  href={`mailto:${EMAIL}`}
                  className="inline-flex items-center gap-2 text-zinc-800 font-medium truncate hover:underline"
                >
                  <Mail className="w-3.5 h-3.5 text-[#0F3D3E] shrink-0" />
                  <span className="truncate">{EMAIL}</span>
                </a>
                <button
                  type="button"
                  onClick={copyEmail}
                  className="p-1 rounded hover:bg-zinc-200 text-zinc-500"
                  title="Copy email"
                >
                  {copiedEmail ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8F7F4] hover:bg-zinc-200/60 border border-zinc-200/80 text-zinc-800 font-medium transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Linkedin className="w-3.5 h-3.5 text-[#0F3D3E]" />
                  LinkedIn Profile
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              </a>

              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8F7F4] hover:bg-zinc-200/60 border border-zinc-200/80 text-zinc-800 font-medium transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Github className="w-3.5 h-3.5 text-[#0F3D3E]" />
                  GrantFlow on GitHub
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              </a>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-zinc-900">
              Architecture Stack
            </h3>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              <li>
                <strong className="text-zinc-900">Contracts:</strong> Solidity 0.8.24, Hardhat 3, Ignition
              </li>
              <li>
                <strong className="text-zinc-900">Matching &amp; API:</strong> Rust, Axum, deterministic 18-decimal WAD QF &amp; Merkle trees
              </li>
              <li>
                <strong className="text-zinc-900">Frontend:</strong> Next.js 16, TypeScript, Viem, Tailwind CSS
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <Suspense fallback={<div className="text-sm text-zinc-500">Loading...</div>}>
      <ContactContent />
    </Suspense>
  );
}
