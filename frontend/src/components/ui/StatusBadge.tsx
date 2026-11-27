import { ReactNode } from "react";

type BadgeTone = "emerald" | "amber" | "indigo" | "rose" | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  indigo: "bg-indigo-50 text-indigo-800 border-indigo-200",
  rose: "bg-rose-50 text-rose-800 border-rose-200",
  neutral: "bg-[#F3F2EE] text-zinc-700 border-zinc-200",
};

export function StatusBadge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
