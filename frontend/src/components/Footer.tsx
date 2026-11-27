import Link from "next/link";
import { Github, Linkedin, Mail, Bug, Sparkles } from "lucide-react";

const GITHUB_URL = "https://github.com/bharathkumaracharips/GrantFlow";
const LINKEDIN_URL = "https://www.linkedin.com/in/ps-bharath-kumar/";
const EMAIL = "bharathkumaracharips@gmail.com";

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2.5 lg:col-span-2">
            <div className="flex items-center gap-2 font-bold text-zinc-900">
              <span className="w-6 h-6 rounded-md bg-[#0F3D3E] flex items-center justify-center text-white font-serif text-sm">
                G
              </span>
              <span>GrantFlow</span>
            </div>
            <p className="text-xs text-zinc-600 max-w-md leading-relaxed">
              Round-based, Sybil-resistant Quadratic Funding protocol built with Solidity, Hardhat 3, Rust (Axum &amp; deterministic QF engine), and Next.js.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={`mailto:${EMAIL}`}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-600 hover:text-zinc-900"
              >
                <Mail className="w-3.5 h-3.5" />
                {EMAIL}
              </a>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Protocol
            </div>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              <li>
                <Link href="/projects" className="hover:text-zinc-900">
                  Projects Directory
                </Link>
              </li>
              <li>
                <Link href="/rounds" className="hover:text-zinc-900">
                  Funding Rounds
                </Link>
              </li>
              <li>
                <Link href="/donate" className="hover:text-zinc-900">
                  Contribute &amp; Match
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-zinc-900">
                  Operations &amp; Claims
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Feedback &amp; Connect
            </div>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              <li>
                <Link
                  href="/contact?mode=issue"
                  className="inline-flex items-center gap-1.5 hover:text-zinc-900"
                >
                  <Bug className="w-3.5 h-3.5" />
                  Report an Issue
                </Link>
              </li>
              <li>
                <Link
                  href="/contact?mode=enhancement"
                  className="inline-flex items-center gap-1.5 hover:text-zinc-900"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Suggest an Enhancement
                </Link>
              </li>
              <li>
                <a
                  href={LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-zinc-900"
                >
                  <Linkedin className="w-3.5 h-3.5" />
                  LinkedIn
                </a>
              </li>
              <li>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-zinc-900"
                >
                  <Github className="w-3.5 h-3.5" />
                  GitHub Repository
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-zinc-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <p>Built by P S Bharath Kumar • MIT License</p>
          <p className="font-mono text-[11px]">
            Solidity 0.8.24 • Rust QF Engine • Next.js
          </p>
        </div>
      </div>
    </footer>
  );
}
