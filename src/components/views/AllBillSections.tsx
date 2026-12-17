"use client";

import React from "react";
import { History, Trash2 } from "lucide-react";
import {
  computeSplitPreview,
  formatRupees,
  getAdvanceNote,
  isAdvanceRow,
  round2,
} from "@/lib/settlement";
import { shortTime } from "@/components/TripSplitShared";
import type { ExpenseRow, TripComputation } from "@/types/tripsplit";

/** Grid of every trip participant's live paid/share/advance/net balance cards. */
export function LiveBalanceGrid({
  tripState,
  isCoreMember,
  onSelectTab,
}: {
  tripState: TripComputation;
  isCoreMember: (name: string) => boolean;
  onSelectTab: (tab: string) => void;
}) {
  return (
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
  );
}

/** Full reverse-chronological trip expense, advance, and settlement log. */
export function TripAuditLogSection({
  tripState,
  isAdmin,
  onDeleteExpense,
}: {
  tripState: TripComputation;
  isAdmin: boolean;
  onDeleteExpense: (exp: ExpenseRow) => void;
}) {
  return (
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
                      <>Direct settlement &bull; {shortTime(exp.created_at)}</>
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
  );
}
