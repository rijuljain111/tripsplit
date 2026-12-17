"use client";

import React from "react";
import { Lock, PiggyBank, Trash2, X } from "lucide-react";
import { formatRupees } from "@/lib/settlement";
import { ADMIN_EMAIL } from "@/lib/supabaseClient";
import { shortTime } from "@/components/TripSplitShared";
import {
  CORE_MEMBERS,
  type SavingsEntry,
  type TripPreset,
} from "@/types/tripsplit";

export function AuthModal({
  authEmail,
  authPassword,
  authBusy,
  authMessage,
  onChangeEmail,
  onChangePassword,
  onSignIn,
  onSignUp,
  onClose,
}: {
  authEmail: string;
  authPassword: string;
  authBusy: boolean;
  authMessage: string | null;
  onChangeEmail: (val: string) => void;
  onChangePassword: (val: string) => void;
  onSignIn: (e: React.FormEvent) => void;
  onSignUp: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              Unlock Trip Admin Mode
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-4 text-xs text-slate-400">
          Only Rijul ({ADMIN_EMAIL}) can add/delete expenses, mark settlements,
          manage extra friends/presets, or access the private Savings Jar. Your
          trip friends never need to sign in.
        </p>

        <form onSubmit={onSignIn} className="space-y-3">
          <input
            type="email"
            required
            value={authEmail}
            onChange={(e) => onChangeEmail(e.target.value)}
            placeholder="Admin Email"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            value={authPassword}
            onChange={(e) => onChangePassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={authBusy}
              className="flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {authBusy ? "Checking..." : "Unlock Admin"}
            </button>
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignUp}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-500 hover:text-white disabled:opacity-50"
            >
              First Time Setup
            </button>
          </div>
        </form>

        {authMessage && (
          <p className="mt-3 text-xs font-medium text-amber-300">
            {authMessage}
          </p>
        )}
      </div>
    </div>
  );
}

export function SavingsJarDrawer({
  totalSavingsBalance,
  hasExtraFriends,
  allMembersCount,
  jarSplitMode,
  onChangeJarSplitMode,
  jarDivisor,
  perPersonRefundFromJar,
  distributedJarTotal,
  leftoverJarRupees,
  savingJarBusy,
  manualSavingsNote,
  manualSavingsAmt,
  onChangeNote,
  onChangeAmt,
  onAddManualSavings,
  onDistributeSavings,
  onDeleteSavingsRow,
  savingsEntries,
  onClose,
}: {
  totalSavingsBalance: number;
  hasExtraFriends: boolean;
  allMembersCount: number;
  jarSplitMode: "all" | "core8";
  onChangeJarSplitMode: (mode: "all" | "core8") => void;
  jarDivisor: number;
  perPersonRefundFromJar: number;
  distributedJarTotal: number;
  leftoverJarRupees: number;
  savingJarBusy: boolean;
  manualSavingsNote: string;
  manualSavingsAmt: string;
  onChangeNote: (val: string) => void;
  onChangeAmt: (val: string) => void;
  onAddManualSavings: (e: React.FormEvent) => void;
  onDistributeSavings: (
    perFriend: number,
    totalReturned: number,
    headcount: number
  ) => void;
  onDeleteSavingsRow: (id: string) => void;
  savingsEntries: SavingsEntry[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-amber-500/40 bg-slate-900 p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PiggyBank className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                Private Savings Jar (Admin Only)
              </h2>
              <p className="text-[11px] text-slate-400">
                Hidden from other trip members by Supabase database RLS.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 rounded-2xl border border-amber-500/30 bg-slate-950 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">
              Total Collected Extra Rupees
            </span>
            <span className="font-mono text-3xl font-bold text-amber-300">
              {formatRupees(totalSavingsBalance)}
            </span>
          </div>

          <div className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-300">
            {hasExtraFriends && (
              <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">Split jar among:</span>
                <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => onChangeJarSplitMode("core8")}
                    className={`rounded-md px-2 py-0.5 ${
                      jarSplitMode === "core8"
                        ? "bg-amber-500/20 text-amber-300"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Core {CORE_MEMBERS.length}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeJarSplitMode("all")}
                    className={`rounded-md px-2 py-0.5 ${
                      jarSplitMode === "all"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    All {allMembersCount}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                End-of-trip ÷ {jarDivisor} friends:{" "}
                <strong className="text-emerald-400">
                  {formatRupees(perPersonRefundFromJar)} back each
                </strong>
                {leftoverJarRupees > 0 && (
                  <span className="text-slate-400">
                    {" "}
                    ({formatRupees(leftoverJarRupees)} unsplit)
                  </span>
                )}
              </span>

              <button
                type="button"
                disabled={savingJarBusy || distributedJarTotal <= 0}
                onClick={() =>
                  onDistributeSavings(
                    perPersonRefundFromJar,
                    distributedJarTotal,
                    jarDivisor
                  )
                }
                className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-40"
              >
                Distribute ÷ {jarDivisor}
              </button>
            </div>
          </div>
        </div>

        <form
          onSubmit={onAddManualSavings}
          className="mb-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={manualSavingsNote}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="Extra cash note (optional)..."
            className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
          />
          <input
            type="number"
            min="1"
            step="0.01"
            value={manualSavingsAmt}
            onChange={(e) => onChangeAmt(e.target.value)}
            placeholder="₹"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none sm:w-24"
          />
          <button
            type="submit"
            disabled={savingJarBusy}
            className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            Add
          </button>
        </form>

        <div className="space-y-2">
          {savingsEntries.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No rounding surplus entries yet. Odd splits like ₹100 ÷ 3
              automatically add +₹2 here.
            </p>
          ) : (
            savingsEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-200">
                    {entry.note}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {shortTime(entry.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-xs font-bold ${
                      entry.amount >= 0 ? "text-amber-300" : "text-emerald-400"
                    }`}
                  >
                    {entry.amount >= 0
                      ? `+${formatRupees(entry.amount)}`
                      : formatRupees(entry.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteSavingsRow(entry.id)}
                    aria-label="Delete savings row"
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function PresetsModal({
  draftPresets,
  allMembers,
  savingPresets,
  onTogglePresetMember,
  onSavePresets,
  onClose,
}: {
  draftPresets: TripPreset[];
  allMembers: string[];
  savingPresets: boolean;
  onTogglePresetMember: (presetId: string, member: string) => void;
  onSavePresets: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">
            Edit Quick Group Presets
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-4 text-xs text-slate-400">
          Changes sync live across all phones via Supabase.
        </p>

        <div className="space-y-4">
          {draftPresets.map((preset) => (
            <div
              key={preset.id}
              className="rounded-xl border border-slate-800 bg-slate-950 p-3.5"
            >
              <div className="mb-2 text-xs font-bold text-emerald-300">
                {preset.label} ({preset.members.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allMembers.map((member) => {
                  const active = preset.members.includes(member);
                  return (
                    <button
                      key={member}
                      type="button"
                      onClick={() => onTogglePresetMember(preset.id, member)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        active
                          ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-200"
                          : "border-slate-800 bg-slate-900 text-slate-500"
                      }`}
                    >
                      {member}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-semibold text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={savingPresets}
            onClick={onSavePresets}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {savingPresets ? "Saving..." : "Save Presets"}
          </button>
        </div>
      </div>
    </div>
  );
}
