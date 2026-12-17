"use client";

import React from "react";
import { CheckCircle2, HandCoins, History, Trash2 } from "lucide-react";
import { formatRupees, getAdvanceNote, round2 } from "@/lib/settlement";
import {
  AdvancePairCard,
  SettlementToggleButtons,
  TransferRow,
  shortTime,
} from "@/components/TripSplitShared";
import type {
  ExpenseRow,
  PersonSummary,
  SettlementTransfer,
  TripComputation,
} from "@/types/tripsplit";

export function PersonTabView({
  activePersonSummary,
  tripState,
  settlementMode,
  onChangeSettlementMode,
  displayedTransfers,
  isAdmin,
  settlingKey,
  onSelectTab,
  onSettle,
  onDeleteExpense,
}: {
  activePersonSummary: PersonSummary;
  tripState: TripComputation;
  settlementMode: "pairwise" | "simplified";
  onChangeSettlementMode: (mode: "pairwise" | "simplified") => void;
  displayedTransfers: SettlementTransfer[];
  isAdmin: boolean;
  settlingKey: string | null;
  onSelectTab: (tab: string) => void;
  onSettle: (from: string, to: string, amount: number) => void;
  onDeleteExpense: (exp: ExpenseRow) => void;
}) {
  const personName = activePersonSummary.name;
  const net = activePersonSummary.netBalance;
  const netAdvHeld = round2(
    activePersonSummary.advancesReceived - activePersonSummary.advancesGiven
  );
  const pureAdvHold = net < -0.01 && netAdvHeld >= Math.abs(net) - 0.01;

  const relevantAdvances = tripState.advancePairs.filter(
    (p) => p.from === personName || p.to === personName
  );
  const relevant = displayedTransfers.filter(
    (tx) => tx.from === personName || tx.to === personName
  );
  const pairwiseIncoming = tripState.pairwiseTransfers.filter(
    (tx) => tx.to === personName
  );
  const pairwiseOutgoing = tripState.pairwiseTransfers.filter(
    (tx) => tx.from === personName
  );
  const inTotal = round2(
    pairwiseIncoming.reduce((acc, tx) => acc + tx.amount, 0)
  );
  const outTotal = round2(
    pairwiseOutgoing.reduce((acc, tx) => acc + tx.amount, 0)
  );
  const relevantOffsets = tripState.autoOffsetPairs.filter(
    (p) => p.personA === personName || p.personB === personName
  );
  const otherTransfers = displayedTransfers.filter(
    (tx) => tx.from !== personName && tx.to !== personName
  );

  return (
    <div className="space-y-5">
      {/* 3 Summary Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-400">
            Total Paid Out of Pocket
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">
            {formatRupees(activePersonSummary.totalPaidOutOfPocket)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-400">
            Total Trip Share
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-200">
            {formatRupees(activePersonSummary.totalChargedShare)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-400">
            Net Status ({personName})
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold ${
              net > 0.01
                ? "text-emerald-400"
                : pureAdvHold
                ? "text-amber-300"
                : net < -0.01
                ? "text-rose-400"
                : "text-slate-300"
            }`}
          >
            {net > 0.01
              ? `Gets back ${formatRupees(net)}`
              : pureAdvHold
              ? `Holds ${formatRupees(Math.abs(net))} Advance`
              : net < -0.01
              ? `Needs to pay ${formatRupees(Math.abs(net))}`
              : "All settled (₹0)"}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            {formatRupees(activePersonSummary.totalPaidOutOfPocket)} bills
            &minus; {formatRupees(activePersonSummary.totalChargedShare)} share
            {activePersonSummary.advancesGiven > 0.01 &&
              ` + ${formatRupees(activePersonSummary.advancesGiven)} adv`}
            {activePersonSummary.advancesReceived > 0.01 &&
              ` − ${formatRupees(activePersonSummary.advancesReceived)} adv held`}
            {activePersonSummary.settlementsPaid > 0.01 &&
              ` + ${formatRupees(activePersonSummary.settlementsPaid)} settled`}
            {activePersonSummary.settlementsReceived > 0.01 &&
              ` − ${formatRupees(activePersonSummary.settlementsReceived)} settled recv`}
          </div>
        </div>
      </section>

      {/* Pre-Trip Advances for this Person */}
      {relevantAdvances.length > 0 && (
        <section className="rounded-2xl border border-amber-500/30 bg-slate-900 p-4 sm:p-5">
          <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-300">
            <HandCoins className="h-4 w-4 text-amber-400" />
            Advance Balance ({personName})
          </h2>
          <div className="space-y-2">
            {relevantAdvances.map((pair) => (
              <AdvancePairCard
                key={`${pair.from}->${pair.to}`}
                pair={pair}
                onSelectTab={onSelectTab}
              />
            ))}
          </div>
        </section>
      )}

      {/* Direct Action List */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-200">
            Direct Transfers for {personName}
          </h2>
          <SettlementToggleButtons
            settlementMode={settlementMode}
            onChangeMode={onChangeSettlementMode}
          />
        </div>

        <div className="space-y-4">
          {inTotal > 0.01 && outTotal > 0.01 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-xs">
              <div className="text-slate-300">
                Bill-by-bill:{" "}
                <strong className="font-mono text-emerald-400">
                  Receives {formatRupees(inTotal)}
                </strong>{" "}
                &minus;{" "}
                <strong className="font-mono text-rose-400">
                  Pays {formatRupees(outTotal)}
                </strong>{" "}
                ={" "}
                <strong className="font-mono text-white">
                  Net{" "}
                  {net >= 0
                    ? `Gets ${formatRupees(net)}`
                    : `Owes ${formatRupees(Math.abs(net))}`}
                </strong>
              </div>
              {settlementMode === "simplified" && (
                <button
                  type="button"
                  onClick={() => onChangeSettlementMode("pairwise")}
                  className="font-semibold text-emerald-300 underline hover:text-emerald-200"
                >
                  View Separate Bills &rarr;
                </button>
              )}
            </div>
          )}

          {relevant.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                {personName} has ₹0 pending transfers right now
                {settlementMode === "simplified" && !tripState.isAllSettled
                  ? " in Minimum UPI mode."
                  : "."}
              </span>
            </div>
          ) : settlementMode === "pairwise" &&
            pairwiseIncoming.length > 0 &&
            pairwiseOutgoing.length > 0 ? (
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-400">
                  To Collect ({formatRupees(inTotal)})
                </div>
                <div className="space-y-1.5">
                  {pairwiseIncoming.map((tx) => (
                    <TransferRow
                      key={`${tx.from}->${tx.to}`}
                      tx={tx}
                      settlementMode={settlementMode}
                      advancePairs={tripState.advancePairs}
                      isAdmin={isAdmin}
                      settlingKey={settlingKey}
                      onSelectTab={onSelectTab}
                      onSettle={onSettle}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-rose-400">
                  To Pay ({formatRupees(outTotal)})
                </div>
                <div className="space-y-1.5">
                  {pairwiseOutgoing.map((tx) => (
                    <TransferRow
                      key={`${tx.from}->${tx.to}`}
                      tx={tx}
                      settlementMode={settlementMode}
                      advancePairs={tripState.advancePairs}
                      isAdmin={isAdmin}
                      settlingKey={settlingKey}
                      onSelectTab={onSelectTab}
                      onSettle={onSettle}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {relevant.map((tx) => (
                <TransferRow
                  key={`${tx.from}->${tx.to}`}
                  tx={tx}
                  settlementMode={settlementMode}
                  advancePairs={tripState.advancePairs}
                  isAdmin={isAdmin}
                  settlingKey={settlingKey}
                  onSelectTab={onSelectTab}
                  onSettle={onSettle}
                />
              ))}
            </div>
          )}

          {relevantOffsets.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5">
              {relevantOffsets.map((pair) => {
                const other =
                  pair.personA === personName ? pair.personB : pair.personA;
                const remaining = tripState.pairwiseTransfers.find(
                  (t) =>
                    (t.from === pair.personA && t.to === pair.personB) ||
                    (t.from === pair.personB && t.to === pair.personA)
                );
                return (
                  <div
                    key={`${pair.personA}-${pair.personB}`}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300"
                  >
                    <span>
                      Mutual bills with{" "}
                      <button
                        type="button"
                        onClick={() => onSelectTab(other)}
                        className="font-bold text-white hover:underline"
                      >
                        {other}
                      </button>
                      : {formatRupees(pair.canceledAmount)} canceled
                      automatically
                    </span>
                    {!remaining ? (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                        {other} &harr; {personName}: ₹0
                      </span>
                    ) : (
                      <span className="rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300">
                        Net: {remaining.from} pays {remaining.to}{" "}
                        {formatRupees(remaining.amount)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {otherTransfers.length > 0 && (
            <div className="border-t border-slate-800/90 pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  Everyone Else&apos;s Pending Transfers
                </span>
                <button
                  type="button"
                  onClick={() => onSelectTab("ALL")}
                  className="text-[11px] font-semibold text-sky-400 hover:underline"
                >
                  Full Final Bill &rarr;
                </button>
              </div>
              <div className="space-y-1.5">
                {otherTransfers.map((tx) => (
                  <TransferRow
                    key={`${tx.from}->${tx.to}`}
                    tx={tx}
                    compact
                    settlementMode={settlementMode}
                    advancePairs={tripState.advancePairs}
                    isAdmin={isAdmin}
                    settlingKey={settlingKey}
                    onSelectTab={onSelectTab}
                    onSettle={onSettle}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Round-by-Round Balance History & Auto-Offset Proof */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-200">
              <History className="h-4 w-4 text-sky-400" />
              Round-by-Round Balance History &amp; Auto-Offset Proof
            </h2>
            <p className="text-xs text-slate-400">
              Every round {personName} paid or shared, showing exact running
              balance after each bill.
            </p>
          </div>
        </div>

        {activePersonSummary.auditHistory.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
            No expenses recorded for {personName} yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {activePersonSummary.auditHistory.map((item) => {
              const advNoteText = item.isAdvance
                ? getAdvanceNote(item.expense.description)
                : null;
              return (
                <div
                  key={item.expense.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          Round #{item.roundNumber}
                        </span>
                        <span className="text-sm font-bold text-white">
                          {item.isAdvance
                            ? `Advance (${item.expense.paid_by} → ${item.expense.split_between[0]})${
                                advNoteText ? ` — ${advNoteText}` : ""
                              }`
                            : item.expense.is_settlement
                            ? `Settlement (${item.expense.paid_by} → ${item.expense.split_between[0]})`
                            : item.expense.description}
                        </span>
                        {item.autoOffsetNote && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              item.isAdvance
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            }`}
                          >
                            {item.autoOffsetNote}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        Paid by{" "}
                        <strong className="text-slate-200">
                          {item.expense.paid_by}
                        </strong>{" "}
                        &bull; {item.isAdvance ? "Advance" : "Bill"}:{" "}
                        {formatRupees(item.expense.amount)} &bull;{" "}
                        {shortTime(item.expense.created_at)}
                      </div>
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(item.expense)}
                        aria-label="Delete expense"
                        className="rounded-lg border border-slate-800 p-1.5 text-slate-500 hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-2.5 text-xs sm:grid-cols-4">
                    <div>
                      <span className="block text-[10px] uppercase text-slate-500">
                        {item.isAdvance ? "Adv Paid" : "Paid"}
                      </span>
                      <span className="font-mono font-semibold text-slate-200">
                        {formatRupees(item.paidOutOfPocket)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-500">
                        {item.isAdvance
                          ? "Adv Recv"
                          : item.expense.is_settlement
                          ? "Settled Recv"
                          : "Share"}
                      </span>
                      <span className="font-mono font-semibold text-slate-300">
                        {formatRupees(item.perPersonShare)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-500">
                        Round +/-
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          item.roundEffect > 0.01
                            ? "text-emerald-400"
                            : item.roundEffect < -0.01
                            ? "text-rose-400"
                            : "text-slate-400"
                        }`}
                      >
                        {item.roundEffect > 0.01
                          ? `+${formatRupees(item.roundEffect)}`
                          : formatRupees(item.roundEffect)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-500">
                        Running Balance
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          item.afterBalance > 0.01
                            ? "text-emerald-400"
                            : item.afterBalance < -0.01
                            ? "text-rose-400"
                            : "text-emerald-300"
                        }`}
                      >
                        {formatRupees(item.beforeBalance)} →{" "}
                        {formatRupees(item.afterBalance)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
