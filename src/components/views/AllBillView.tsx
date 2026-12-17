"use client";

import React from "react";
import { CheckCircle2, HandCoins, History, Trash2 } from "lucide-react";
import {
  computeSplitPreview,
  formatRupees,
  getAdvanceNote,
  isAdvanceRow,
  round2,
} from "@/lib/settlement";
import {
  AdvancePairCard,
  SettlementToggleButtons,
  TransferRow,
  isUnusedAdvanceTransfer,
  shortTime,
} from "@/components/TripSplitShared";
import type {
  ExpenseRow,
  SettlementTransfer,
  TripComputation,
} from "@/types/tripsplit";

export function AllBillView({
  tripState,
  settlementMode,
  onChangeSettlementMode,
  displayedTransfers,
  groupedPairwiseByCreditor,
  isCoreMember,
  isAdmin,
  settlingKey,
  onSelectTab,
  onSettle,
  onDeleteExpense,
}: {
  tripState: TripComputation;
  settlementMode: "pairwise" | "simplified";
  onChangeSettlementMode: (mode: "pairwise" | "simplified") => void;
  displayedTransfers: SettlementTransfer[];
  groupedPairwiseByCreditor: Array<[string, SettlementTransfer[]]>;
  isCoreMember: (name: string) => boolean;
  isAdmin: boolean;
  settlingKey: string | null;
  onSelectTab: (tab: string) => void;
  onSettle: (from: string, to: string, amount: number) => void;
  onDeleteExpense: (exp: ExpenseRow) => void;
}) {
  return (
    <div className="space-y-5">
      {/* Final Settlement Plan */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-200">
              Final Settlement Plan (Who Pays Whom)
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {settlementMode === "pairwise"
                ? "Direct bill-by-bill pairs (mutual bills auto-cancel to ₹0)."
                : "Merged into minimum total UPI transfers so everyone reaches ₹0 net."}
            </p>
          </div>

          <SettlementToggleButtons
            settlementMode={settlementMode}
            onChangeMode={onChangeSettlementMode}
            pairwiseCount={tripState.pairwiseTransfers.length}
            simplifiedCount={tripState.settlements.length}
          />
        </div>

        {tripState.isAllSettled ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <span>All settled up! Everyone&apos;s bill is ₹0.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {settlementMode === "simplified" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-100">
                <span>
                  <strong>Why fewer / smaller numbers here?</strong> Minimum UPI
                  offsets what friends owe you directly against what you owe
                  others (saving extra transfers).
                </span>
                <button
                  type="button"
                  onClick={() => onChangeSettlementMode("pairwise")}
                  className="shrink-0 font-bold text-emerald-300 underline hover:text-emerald-200"
                >
                  Show Direct By Bill ({tripState.pairwiseTransfers.length})
                  &rarr;
                </button>
              </div>
            )}

            {settlementMode === "pairwise" ? (
              <div className="space-y-3">
                {groupedPairwiseByCreditor.map(([creditor, list]) => {
                  const groupTotal = round2(
                    list.reduce((acc, tx) => acc + tx.amount, 0)
                  );
                  const advRefundCount = list.filter((tx) =>
                    isUnusedAdvanceTransfer(
                      tripState.advancePairs,
                      tx.from,
                      tx.to
                    )
                  ).length;
                  const allAdvRefunds =
                    advRefundCount > 0 && advRefundCount === list.length;
                  const someAdvRefunds =
                    advRefundCount > 0 && advRefundCount < list.length;
                  return (
                    <div
                      key={creditor}
                      className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-200">
                          {allAdvRefunds
                            ? "Unused advance held for "
                            : someAdvRefunds
                            ? "Bills & advance for "
                            : "Collect for "}
                          <button
                            type="button"
                            onClick={() => onSelectTab(creditor)}
                            className="text-emerald-400 hover:underline"
                          >
                            {creditor}
                          </button>
                          {!allAdvRefunds && !someAdvRefunds ? "'s bills" : ""}
                        </span>
                        <span className="font-mono font-bold text-emerald-300">
                          Total {formatRupees(groupTotal)}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {list.map((tx) => (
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
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayedTransfers.map((tx) => (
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

            {tripState.autoOffsetPairs.length > 0 && (
              <div className="mt-3 space-y-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                  Auto-Canceled Mutual Bills (₹0 Transfers Needed)
                </div>
                {tripState.autoOffsetPairs.map((pair) => {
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
                        <strong className="text-white">{pair.personA}</strong>{" "}
                        &harr;{" "}
                        <strong className="text-white">{pair.personB}</strong>:{" "}
                        {formatRupees(pair.canceledAmount)} canceled
                        automatically
                      </span>
                      {!remaining ? (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                          ₹0 owed each other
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
          </div>
        )}
      </section>

      {/* Pre-Trip Advances Tracker */}
      {tripState.hasAnyAdvances && (
        <section className="rounded-2xl border border-amber-500/30 bg-slate-900 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-300">
                <HandCoins className="h-4 w-4 text-amber-400" />
                Pre-Trip Advances &amp; Remaining Credit
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Expenses paid by the receiver deduct from these advances first.
                Switch to Minimum UPI above if someone else pays and you want
                cross-debts merged.
              </p>
            </div>
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
              {tripState.advancePairs.length}{" "}
              {tripState.advancePairs.length === 1 ? "friend" : "friends"}
            </span>
          </div>
          <div className="space-y-2">
            {tripState.advancePairs.map((pair) => (
              <AdvancePairCard
                key={`${pair.from}->${pair.to}`}
                pair={pair}
                onSelectTab={onSelectTab}
              />
            ))}
          </div>
        </section>
      )}

      {/* All Members Net Snapshot */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-200">
          Everyone&apos;s Live Balance (Tap a Name for Proof History)
        </h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {tripState.allPeople.map((name) => {
            const s = tripState.summariesByPerson[name];
            const net = s ? s.netBalance : 0;
            const netAdvHeld = s
              ? round2(s.advancesReceived - s.advancesGiven)
              : 0;
            const isPureAdvanceHolder =
              net < -0.01 && netAdvHeld >= Math.abs(net) - 0.01;
            const billIn = round2(
              tripState.pairwiseTransfers
                .filter((t) => t.to === name)
                .reduce((acc, t) => acc + t.amount, 0)
            );
            const billOut = round2(
              tripState.pairwiseTransfers
                .filter((t) => t.from === name)
                .reduce((acc, t) => acc + t.amount, 0)
            );
            return (
              <button
                key={name}
                type="button"
                onClick={() => onSelectTab(name)}
                className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-left transition hover:border-slate-700"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 truncate text-xs font-bold text-white">
                    <span>{name}</span>
                    {!isCoreMember(name) && (
                      <span className="rounded bg-indigo-500/20 px-1 py-0.5 text-[9px] font-semibold text-indigo-300">
                        Extra
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    Paid {formatRupees(s.totalPaidOutOfPocket)}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500">
                  Share: {formatRupees(s.totalChargedShare)}
                </div>
                {(s.advancesGiven > 0.01 || s.advancesReceived > 0.01) && (
                  <div className="mt-0.5 text-[10px] font-medium text-amber-300/90">
                    {s.advancesGiven > 0.01
                      ? `Adv: +${formatRupees(s.advancesGiven)}`
                      : `Adv Held: ${formatRupees(s.advancesReceived)}`}
                  </div>
                )}
                <div
                  className={`mt-1.5 font-mono text-base font-bold ${
                    net > 0.01
                      ? "text-emerald-400"
                      : isPureAdvanceHolder
                      ? "text-amber-300"
                      : net < -0.01
                      ? "text-rose-400"
                      : "text-slate-400"
                  }`}
                >
                  {net > 0.01
                    ? `Gets ${formatRupees(net)}`
                    : isPureAdvanceHolder
                    ? `Holds Adv ${formatRupees(Math.abs(net))}`
                    : net < -0.01
                    ? `Owes ${formatRupees(Math.abs(net))}`
                    : "₹0 Settled"}
                </div>
                {billIn > 0.01 && billOut > 0.01 && (
                  <div className="mt-1 font-mono text-[10px] text-slate-400">
                    <span className="text-emerald-400">
                      +{formatRupees(billIn)}
                    </span>{" "}
                    &minus;{" "}
                    <span className="text-rose-400">
                      {formatRupees(billOut)}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Full Trip Audit Log */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-200">
              Trip Expense &amp; Settlement Audit Log
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {tripState.newestFirstExpenses.length} entries
          </span>
        </div>

        {tripState.newestFirstExpenses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
            No expenses logged yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {tripState.newestFirstExpenses.map((exp, idx) => {
              const roundNo = tripState.newestFirstExpenses.length - idx;
              const splitCalc = computeSplitPreview(
                exp.amount,
                exp.split_between.length
              );
              const isAdv = isAdvanceRow(exp);
              const advNoteText = isAdv
                ? getAdvanceNote(exp.description)
                : null;
              return (
                <div
                  key={exp.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        #{roundNo}
                      </span>
                      <span className="text-sm font-semibold text-white">
                        {isAdv
                          ? `Advance: ${exp.paid_by} → ${exp.split_between[0]}${
                              advNoteText ? ` (${advNoteText})` : ""
                            }`
                          : exp.is_settlement
                          ? `Settlement: ${exp.paid_by} → ${exp.split_between[0]}`
                          : exp.description}
                      </span>
                      {isAdv ? (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          ADVANCE
                        </span>
                      ) : (
                        exp.is_settlement && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            SETTLED
                          </span>
                        )
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {isAdv ? (
                        <>
                          Pre-trip advance held by {exp.split_between[0]} &bull;{" "}
                          {shortTime(exp.created_at)}
                        </>
                      ) : exp.is_settlement ? (
                        <>
                          Direct settlement &bull; {shortTime(exp.created_at)}
                        </>
                      ) : (
                        <>
                          Paid by{" "}
                          <strong className="text-slate-200">
                            {exp.paid_by}
                          </strong>{" "}
                          &bull;{" "}
                          <strong className="text-sky-300">
                            {formatRupees(splitCalc.perPersonCharge)} each
                          </strong>{" "}
                          ({exp.split_between.join(", ")}) &bull;{" "}
                          {shortTime(exp.created_at)}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-bold text-white">
                      {formatRupees(exp.amount)}
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp)}
                        aria-label="Delete expense"
                        className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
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
