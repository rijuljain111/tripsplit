"use client";

import React from "react";
import { ArrowRight, HandCoins } from "lucide-react";
import { formatRupees, round2 } from "@/lib/settlement";
import {
  CORE_MEMBERS,
  type AdvancePairSummary,
  type SettlementTransfer,
  type TripPreset,
} from "@/types/tripsplit";

export const DEFAULT_PRESETS: TripPreset[] = [
  {
    id: "borivali_4",
    label: "Borivali 4 (House)",
    members: ["Rijul", "Debajit", "Rishabh", "Ruchita"],
  },
  {
    id: "mumbai_6",
    label: "Mumbai 6 (City)",
    members: ["Rijul", "Debajit", "Rishabh", "Ruchita", "Hetika", "Heet"],
  },
  {
    id: "iitb_8",
    label: "IIT Bombay 8 (All)",
    members: [...CORE_MEMBERS],
  },
];

export function shortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function isUnusedAdvanceTransfer(
  advancePairs: AdvancePairSummary[],
  from: string,
  to: string
): boolean {
  return advancePairs.some(
    (p) => p.from === to && p.to === from && p.remainingBalance > 0.01
  );
}

export function SettlementToggleButtons({
  settlementMode,
  onChangeMode,
  pairwiseCount,
  simplifiedCount,
}: {
  settlementMode: "pairwise" | "simplified";
  onChangeMode: (mode: "pairwise" | "simplified") => void;
  pairwiseCount?: number;
  simplifiedCount?: number;
}) {
  return (
    <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1 text-[11px] font-semibold">
      <button
        type="button"
        onClick={() => onChangeMode("pairwise")}
        className={`rounded-lg px-2.5 py-1 transition ${
          settlementMode === "pairwise"
            ? "bg-emerald-500/20 text-emerald-300"
            : "text-slate-400 hover:text-white"
        }`}
      >
        {typeof pairwiseCount === "number"
          ? `Direct By Bill (${pairwiseCount})`
          : "Direct By Bill"}
      </button>
      <button
        type="button"
        onClick={() => onChangeMode("simplified")}
        className={`rounded-lg px-2.5 py-1 transition ${
          settlementMode === "simplified"
            ? "bg-sky-500/20 text-sky-300"
            : "text-slate-400 hover:text-white"
        }`}
      >
        {typeof simplifiedCount === "number"
          ? `Minimum UPI (${simplifiedCount})`
          : "Minimum UPI"}
      </button>
    </div>
  );
}

export function TransferRow({
  tx,
  compact = false,
  settlementMode,
  advancePairs,
  isAdmin,
  settlingKey,
  onSelectTab,
  onSettle,
}: {
  tx: SettlementTransfer;
  compact?: boolean;
  settlementMode: "pairwise" | "simplified";
  advancePairs: AdvancePairSummary[];
  isAdmin: boolean;
  settlingKey: string | null;
  onSelectTab: (tab: string) => void;
  onSettle: (from: string, to: string, amount: number) => void;
}) {
  const key = `${tx.from}->${tx.to}`;
  const isAdvRefund =
    settlementMode === "pairwise" &&
    isUnusedAdvanceTransfer(advancePairs, tx.from, tx.to);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border ${
        compact
          ? "border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
          : "border-slate-800 bg-slate-950/80 px-3.5 py-3 text-sm"
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectTab(tx.from)}
          className="font-bold text-rose-400 hover:underline"
        >
          {tx.from}
        </button>
        <span className="text-xs text-slate-400">
          {isAdvRefund ? "holds / returns" : "pays"}
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
        <button
          type="button"
          onClick={() => onSelectTab(tx.to)}
          className="font-bold text-emerald-400 hover:underline"
        >
          {tx.to}
        </button>
        <span
          className={`ml-1 rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono font-bold text-white ${
            compact ? "text-xs" : "text-sm"
          }`}
        >
          {formatRupees(tx.amount)}
        </span>
        {isAdvRefund && (
          <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
            Unused Advance
          </span>
        )}
      </div>

      {isAdmin && (
        <button
          type="button"
          disabled={settlingKey === key}
          onClick={() => onSettle(tx.from, tx.to, tx.amount)}
          className={`rounded-xl bg-emerald-500/20 font-bold text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-50 ${
            compact ? "px-2.5 py-1 text-[11px]" : "px-3.5 py-1.5 text-xs"
          }`}
        >
          {settlingKey === key
            ? "Settling..."
            : isAdvRefund
            ? "Refund / Settle"
            : "Settle"}
        </button>
      )}
    </div>
  );
}

export function AdvancePairCard({
  pair,
  onSelectTab,
}: {
  pair: AdvancePairSummary;
  onSelectTab: (tab: string) => void;
}) {
  const remaining = round2(pair.remainingBalance);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-500/25 bg-slate-950/80 px-3.5 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => onSelectTab(pair.from)}
            className="font-bold text-amber-300 hover:underline"
          >
            {pair.from}
          </button>
          <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
          <button
            type="button"
            onClick={() => onSelectTab(pair.to)}
            className="font-bold text-emerald-300 hover:underline"
          >
            {pair.to}
          </button>
          <span className="ml-1 inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
            <HandCoins className="h-3 w-3 text-amber-400" />
            Advance: {formatRupees(pair.advanceGiven)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400">
          <span>
            Cut by {pair.to}&apos;s bills:{" "}
            <strong className="font-mono text-slate-200">
              {formatRupees(pair.billsCutByReceiver)}
            </strong>
          </span>
          {pair.billsOwedByReceiver > 0.01 && (
            <span>
              &bull; {pair.to} owed {pair.from} bills:{" "}
              <strong className="font-mono text-slate-200">
                +{formatRupees(pair.billsOwedByReceiver)}
              </strong>
            </span>
          )}
          {Math.abs(pair.netSettled) > 0.01 && (
            <span>
              &bull; Settled/Refunded:{" "}
              <strong className="font-mono text-slate-200">
                {formatRupees(Math.abs(pair.netSettled))}
              </strong>
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0">
        {remaining > 0.01 ? (
          <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-300">
            {formatRupees(remaining)} adv left with {pair.to}
          </span>
        ) : remaining < -0.01 ? (
          <span className="inline-flex items-center rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-xs font-bold text-rose-300">
            Adv used • {pair.from} owes {formatRupees(Math.abs(remaining))}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-bold text-emerald-300">
            ₹0 • Fully adjusted
          </span>
        )}
      </div>
    </div>
  );
}
