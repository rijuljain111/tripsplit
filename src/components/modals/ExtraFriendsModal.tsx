"use client";

import React from "react";
import { Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { formatRupees } from "@/lib/settlement";
import { CORE_MEMBERS, type PersonSummary } from "@/types/tripsplit";

export function ExtraFriendsModal({
  extraFriends,
  summariesByPerson,
  newFriendInput,
  onChangeNewFriendInput,
  includeNewInSplit,
  onChangeIncludeNewInSplit,
  savingFriends,
  editingFriend,
  renameValue,
  onChangeRenameValue,
  onStartEditing,
  onCancelEditing,
  onAddExtraFriends,
  onRenameExtraFriend,
  onRemoveExtraFriend,
  onSelectTab,
  onClose,
}: {
  extraFriends: string[];
  summariesByPerson: Record<string, PersonSummary>;
  newFriendInput: string;
  onChangeNewFriendInput: (val: string) => void;
  includeNewInSplit: boolean;
  onChangeIncludeNewInSplit: (val: boolean) => void;
  savingFriends: boolean;
  editingFriend: string | null;
  renameValue: string;
  onChangeRenameValue: (val: string) => void;
  onStartEditing: (name: string) => void;
  onCancelEditing: () => void;
  onAddExtraFriends: (e: React.FormEvent) => void;
  onRenameExtraFriend: (oldName: string) => void;
  onRemoveExtraFriend: (name: string) => void;
  onSelectTab: (tab: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-sky-500/40 bg-slate-900 p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                Extra Friends &amp; Individual Tabs
              </h2>
              <p className="text-[11px] text-slate-400">
                Add 1, 3, or more extra friends — each gets their own live tab,
                Paid By, Split Among &amp; Advance chips across all phones.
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

        <form
          onSubmit={onAddExtraFriends}
          className="mb-4 space-y-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3.5"
        >
          <label className="block text-xs font-semibold text-slate-300">
            Add Friend Name(s)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newFriendInput}
              onChange={(e) => onChangeNewFriendInput(e.target.value)}
              placeholder="e.g., Karan, Diya, Kabir (comma-separated for 3+)"
              className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingFriends}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {savingFriends ? "Saving..." : "Add Friend(s)"}
            </button>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-400">
            <input
              type="checkbox"
              checked={includeNewInSplit}
              onChange={(e) => onChangeIncludeNewInSplit(e.target.checked)}
              className="h-3.5 w-3.5 accent-sky-400"
            />
            <span>Also select new friend(s) in Split Among right away</span>
          </label>
        </form>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Extra Friends ({extraFriends.length})</span>
            <span>Core {CORE_MEMBERS.length} always kept</span>
          </div>

          {extraFriends.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
              No extra friends added yet. Type 1 name or 3 comma-separated names
              above (e.g. &ldquo;Aarav, Riya, Kabir&rdquo;).
            </p>
          ) : (
            extraFriends.map((friend) => {
              const s = summariesByPerson[friend];
              const net = s ? s.netBalance : 0;
              const isEditing = editingFriend === friend;
              return (
                <div
                  key={friend}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2.5"
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => onChangeRenameValue(e.target.value)}
                        className="flex-1 rounded-lg border border-sky-500/50 bg-slate-900 px-2.5 py-1 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingFriends}
                        onClick={() => onRenameExtraFriend(friend)}
                        className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={onCancelEditing}
                        className="rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-indigo-400" />
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTab(friend);
                            onClose();
                          }}
                          className="text-xs font-bold text-white hover:text-sky-300 hover:underline"
                        >
                          {friend}
                        </button>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            net > 0.01
                              ? "text-emerald-400"
                              : net < -0.01
                              ? "text-rose-400"
                              : "text-slate-500"
                          }`}
                        >
                          {net > 0.01
                            ? `Gets ${formatRupees(net)}`
                            : net < -0.01
                            ? `Owes ${formatRupees(Math.abs(net))}`
                            : "₹0"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStartEditing(friend)}
                          aria-label={`Rename ${friend}`}
                          className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-sky-500/40 hover:text-sky-300"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={savingFriends}
                          onClick={() => onRemoveExtraFriend(friend)}
                          aria-label={`Remove ${friend}`}
                          className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
