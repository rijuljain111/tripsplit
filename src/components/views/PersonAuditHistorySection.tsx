"use client";

import React from "react";
import { History, Trash2 } from "lucide-react";
import { formatRupees, getAdvanceNote } from "@/lib/settlement";
import { shortTime } from "@/components/TripSplitShared";
import type { ExpenseRow, PersonSummary } from "@/types/tripsplit";

/** Chronological anti-scam running-balance proof table for one participant. */
export function PersonAuditHistorySection({
  activePersonSummary,
  isAdmin,
  onDeleteExpense,
}: {
  activePersonSummary: PersonSummary;
  isAdmin: boolean;
  onDeleteExpense: (exp: ExpenseRow) => void;
}) {
  const personName = activePersonSummary.name;

  return (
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
  );
}
