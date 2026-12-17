"use client";

import React from "react";
import { HandCoins, UserPlus } from "lucide-react";
import { formatRupees, round2 } from "@/lib/settlement";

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

/** Form for recording a pre-trip advance deposit held before bills are logged. */
export function AdvanceFormSection({
  allMembers,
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
}: {
  allMembers: string[];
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
}) {
  return (
    <form onSubmit={onSubmitAdvance} className="space-y-4">
      <p className="text-xs text-slate-400">
        Friend paying money beforehand? Future expenses paid by the receiver will
        automatically cut from this advance first — later they only pay the
        extra (if needed).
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
              <strong className="text-slate-100">{effectiveAdvTo}</strong> will
              cut from this first.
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
  );
}
