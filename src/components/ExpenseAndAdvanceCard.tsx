"use client";

import React from "react";
import {
  Coins,
  HandCoins,
  Plus,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { formatRupees, round2 } from "@/lib/settlement";
import type { TripPreset } from "@/types/tripsplit";

function AdvancePartyPicker({
  label,
  allMembers,
  selected,
  otherSelected,
  onSelectMember,
  useCustom,
  onToggleCustom,
  customValue,
  onChangeCustom,
  placeholder,
  activeClass,
}: {
  label: string;
  allMembers: string[];
  selected: string;
  otherSelected: string;
  onSelectMember: (member: string) => void;
  useCustom: boolean;
  onToggleCustom: () => void;
  customValue: string;
  onChangeCustom: (val: string) => void;
  placeholder: string;
  activeClass: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="text-xs font-medium text-slate-400">{label}</label>
        <button
          type="button"
          onClick={onToggleCustom}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300"
        >
          <UserPlus className="h-3 w-3" />
          {useCustom ? "Choose from friends" : "Other / Custom person"}
        </button>
      </div>

      {useCustom ? (
        <input
          type="text"
          required
          value={customValue}
          onChange={(e) => onChangeCustom(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
        />
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {allMembers.map((member) => {
            const active = selected === member;
            const isOther = otherSelected === member;
            return (
              <button
                key={member}
                type="button"
                onClick={() => onSelectMember(member)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? activeClass
                    : isOther
                    ? "border-slate-800/60 bg-slate-950/40 text-slate-500 hover:border-slate-700 hover:text-slate-300"
                    : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-white"
                }`}
              >
                {member}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ExpenseAndAdvanceCard({
  entryMode,
  onChangeEntryMode,
  allMembers,
  hasExtraFriends,
  presets,
  description,
  onChangeDescription,
  amountInput,
  onChangeAmountInput,
  paidBy,
  onChangePaidBy,
  useCustomPayer,
  onToggleCustomPayer,
  customPayerName,
  onChangeCustomPayerName,
  selectedSplit,
  splitChipCandidates,
  onApplyPreset,
  onSelectAllMembers,
  onClearSplit,
  onToggleSplitMember,
  livePreview,
  savingExpense,
  onSubmitExpense,
  advFrom,
  onSelectAdvFrom,
  useCustomAdvFrom,
  onToggleCustomAdvFrom,
  customAdvFromName,
  onChangeCustomAdvFromName,
  advTo,
  onSelectAdvTo,
  useCustomAdvTo,
  onToggleCustomAdvTo,
  customAdvToName,
  onChangeCustomAdvToName,
  advAmountInput,
  onChangeAdvAmountInput,
  advNote,
  onChangeAdvNote,
  effectiveAdvFrom,
  effectiveAdvTo,
  savingAdvance,
  onSubmitAdvance,
  onOpenFriendsModal,
}: {
  entryMode: "expense" | "advance";
  onChangeEntryMode: (mode: "expense" | "advance") => void;
  allMembers: string[];
  hasExtraFriends: boolean;
  presets: TripPreset[];
  description: string;
  onChangeDescription: (val: string) => void;
  amountInput: string;
  onChangeAmountInput: (val: string) => void;
  paidBy: string;
  onChangePaidBy: (member: string) => void;
  useCustomPayer: boolean;
  onToggleCustomPayer: () => void;
  customPayerName: string;
  onChangeCustomPayerName: (val: string) => void;
  selectedSplit: string[];
  splitChipCandidates: string[];
  onApplyPreset: (presetId: string) => void;
  onSelectAllMembers: () => void;
  onClearSplit: () => void;
  onToggleSplitMember: (member: string) => void;
  livePreview: {
    realAmount: number;
    perPersonCharge: number;
    chargedTotal: number;
    surplusForSavings: number;
  };
  savingExpense: boolean;
  onSubmitExpense: (e: React.FormEvent) => void;
  advFrom: string;
  onSelectAdvFrom: (member: string) => void;
  useCustomAdvFrom: boolean;
  onToggleCustomAdvFrom: () => void;
  customAdvFromName: string;
  onChangeCustomAdvFromName: (val: string) => void;
  advTo: string;
  onSelectAdvTo: (member: string) => void;
  useCustomAdvTo: boolean;
  onToggleCustomAdvTo: () => void;
  customAdvToName: string;
  onChangeCustomAdvToName: (val: string) => void;
  advAmountInput: string;
  onChangeAdvAmountInput: (val: string) => void;
  advNote: string;
  onChangeAdvNote: (val: string) => void;
  effectiveAdvFrom: string;
  effectiveAdvTo: string;
  savingAdvance: boolean;
  onSubmitAdvance: (e: React.FormEvent) => void;
  onOpenFriendsModal: () => void;
}) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-lg sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-200">
            {entryMode === "expense"
              ? "Add Trip Expense"
              : "Record Advance / Pre-Payment"}
          </h2>
        </div>

        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onChangeEntryMode("expense")}
            className={`rounded-lg px-2.5 py-1 transition ${
              entryMode === "expense"
                ? "bg-emerald-500/20 text-emerald-300"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Add Expense
          </button>
          <button
            type="button"
            onClick={() => onChangeEntryMode("advance")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
              entryMode === "advance"
                ? "bg-amber-500/20 text-amber-300"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <HandCoins className="h-3.5 w-3.5" />
            Advance / Pre-Pay
          </button>
        </div>
      </div>

      {entryMode === "expense" ? (
        <>
          <div className="mb-2 text-[11px] font-medium text-emerald-400">
            Option A: Whole-Rupee Split → Surplus to Jar
          </div>
          <form onSubmit={onSubmitExpense} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  What for?
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => onChangeDescription(e.target.value)}
                  placeholder="e.g., IITB Food Court, Borivali Auto"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => onChangeAmountInput(e.target.value)}
                  placeholder="500"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-400">
                  Paid By
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenFriendsModal}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    <Plus className="h-3 w-3" />
                    Add Extra Friend / Tab
                  </button>
                  <button
                    type="button"
                    onClick={onToggleCustomPayer}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                  >
                    <UserPlus className="h-3 w-3" />
                    {useCustomPayer
                      ? "Choose from friends"
                      : "Other / Random person"}
                  </button>
                </div>
              </div>

              {useCustomPayer ? (
                <input
                  type="text"
                  required
                  value={customPayerName}
                  onChange={(e) => onChangeCustomPayerName(e.target.value)}
                  placeholder="Type who paid (e.g., Karan / Friend)..."
                  className="w-full rounded-xl border border-sky-500/40 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {allMembers.map((member) => {
                    const active = paidBy === member;
                    return (
                      <button
                        key={member}
                        type="button"
                        onClick={() => onChangePaidBy(member)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                            : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-white"
                        }`}
                      >
                        {member}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-400">
                  Split Among ({selectedSplit.length} selected)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset.id)}
                      className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300"
                    >
                      {preset.label.split(" (")[0]}
                    </button>
                  ))}
                  {hasExtraFriends && (
                    <button
                      type="button"
                      onClick={onSelectAllMembers}
                      className="rounded-lg border border-indigo-500/50 bg-indigo-500/20 px-2.5 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
                    >
                      All ({allMembers.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearSplit}
                    className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-rose-400"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {splitChipCandidates.map((member) => {
                  const checked = selectedSplit.includes(member);
                  return (
                    <button
                      key={member}
                      type="button"
                      onClick={() => onToggleSplitMember(member)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        checked
                          ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                          : "border-slate-800 bg-slate-950 text-slate-500 hover:border-slate-700 hover:text-slate-300"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          checked ? "bg-sky-400" : "bg-slate-700"
                        }`}
                      />
                      {member}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5 text-xs">
                {livePreview.realAmount > 0 && selectedSplit.length > 0 ? (
                  <>
                    <div className="font-semibold text-slate-200">
                      {formatRupees(livePreview.perPersonCharge)} per person{" "}
                      <span className="text-slate-400">
                        (Collect {formatRupees(livePreview.chargedTotal)} ÷{" "}
                        {selectedSplit.length})
                      </span>
                    </div>
                    {livePreview.surplusForSavings > 0 && (
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                        <Coins className="h-3.5 w-3.5" />+
                        {formatRupees(livePreview.surplusForSavings)} rounds up
                        into Secret Savings Jar
                      </div>
                    )}
                  </>
                ) : (
                  <span className="text-slate-500">
                    Enter amount &amp; select who ate to preview split
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={savingExpense}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {savingExpense ? "Saving..." : "Save Expense"}
              </button>
            </div>
          </form>
        </>
      ) : (
        <form onSubmit={onSubmitAdvance} className="space-y-4">
          <p className="text-xs text-slate-400">
            Friend paying money beforehand? Future expenses paid by the receiver
            will automatically cut from this advance first — later they only pay
            the extra (if needed).
          </p>

          <AdvancePartyPicker
            label="Which Friend Paid (From)"
            allMembers={allMembers}
            selected={advFrom}
            otherSelected={useCustomAdvTo ? "" : advTo}
            onSelectMember={onSelectAdvFrom}
            useCustom={useCustomAdvFrom}
            onToggleCustom={onToggleCustomAdvFrom}
            customValue={customAdvFromName}
            onChangeCustom={onChangeCustomAdvFromName}
            placeholder="Type friend's name who paid..."
            activeClass="border-amber-500 bg-amber-500/20 text-amber-200"
          />

          <AdvancePartyPicker
            label="Paid To Whom (Receiver / Holder)"
            allMembers={allMembers}
            selected={advTo}
            otherSelected={useCustomAdvFrom ? "" : advFrom}
            onSelectMember={onSelectAdvTo}
            useCustom={useCustomAdvTo}
            onToggleCustom={onToggleCustomAdvTo}
            customValue={customAdvToName}
            onChangeCustom={onChangeCustomAdvToName}
            placeholder="Type receiver's name..."
            activeClass="border-emerald-500 bg-emerald-500/20 text-emerald-300"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                How Many Rupees (₹)
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                inputMode="decimal"
                value={advAmountInput}
                onChange={(e) => onChangeAdvAmountInput(e.target.value)}
                placeholder="2000"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Note (optional)
              </label>
              <input
                type="text"
                value={advNote}
                onChange={(e) => onChangeAdvNote(e.target.value)}
                placeholder="e.g., Before trip advance via GPay / Cash"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-300">
              {effectiveAdvFrom &&
              effectiveAdvTo &&
              parseFloat(advAmountInput) > 0 ? (
                <span>
                  <strong className="text-amber-300">{effectiveAdvFrom}</strong>{" "}
                  gives{" "}
                  <strong className="text-emerald-300">{effectiveAdvTo}</strong>{" "}
                  <strong className="font-mono text-white">
                    {formatRupees(round2(parseFloat(advAmountInput)))}
                  </strong>{" "}
                  beforehand — bills paid by{" "}
                  <strong className="text-slate-100">{effectiveAdvTo}</strong>{" "}
                  will cut from this first.
                </span>
              ) : (
                <span className="text-slate-500">
                  Select sender, receiver &amp; amount to record advance
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={savingAdvance}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <HandCoins className="h-4 w-4" />
              {savingAdvance ? "Saving..." : "Save Advance"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
