"use client";

import React from "react";
import {
  IndianRupee,
  Lock,
  LogOut,
  PiggyBank,
  RefreshCw,
  SlidersHorizontal,
  Unlock,
  UserPlus,
} from "lucide-react";
import { formatRupees } from "@/lib/settlement";
import type { TripComputation } from "@/types/tripsplit";

/** Sticky app bar, admin quick controls, and horizontally scrollable member tabs. */
export function TripSplitHeader({
  realtimeLive,
  tripState,
  isAdmin,
  totalSavingsBalance,
  extraFriendsCount,
  activeTab,
  isCoreMember,
  onRefresh,
  onOpenSavingsDrawer,
  onOpenFriendsModal,
  onOpenPresetsModal,
  onSignOut,
  onOpenAuthModal,
  onSelectTab,
}: {
  realtimeLive: boolean;
  tripState: TripComputation;
  isAdmin: boolean;
  totalSavingsBalance: number;
  extraFriendsCount: number;
  activeTab: string;
  isCoreMember: (name: string) => boolean;
  onRefresh: () => void;
  onOpenSavingsDrawer: () => void;
  onOpenFriendsModal: () => void;
  onOpenPresetsModal: () => void;
  onSignOut: () => void;
  onOpenAuthModal: () => void;
  onSelectTab: (tab: string) => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/40">
            <IndianRupee className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                TripSplit
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  realtimeLive
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    realtimeLive
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-slate-500"
                  }`}
                />
                {realtimeLive ? "Live Sync" : "Syncing"}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Total Spend: {formatRupees(tripState.totalTripSpend)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh expenses"
            className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:border-slate-700 hover:text-white"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={onOpenSavingsDrawer}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <PiggyBank className="h-3.5 w-3.5" />
                <span>{formatRupees(totalSavingsBalance)}</span>
              </button>
              <button
                type="button"
                onClick={onOpenFriendsModal}
                aria-label="Add or manage extra friends and tabs"
                title="Add or manage extra friends & tabs"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:border-sky-500/50 hover:text-white"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Friends</span>
                {extraFriendsCount > 0 && (
                  <span className="rounded-full bg-sky-500/20 px-1.5 text-[10px] font-bold text-sky-300">
                    +{extraFriendsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenPresetsModal}
                aria-label="Edit group presets"
                className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:border-slate-700 hover:text-white"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Signed in as Admin (tap to lock)"
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin</span>
                <LogOut className="h-3 w-3 opacity-80" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-emerald-500/50 hover:text-white"
            >
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              <span>View Only</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Scrollable Member Tabs */}
      <div className="mx-auto max-w-4xl border-t border-slate-900/90 px-3 pb-2.5 pt-2 sm:px-5">
        <nav
          aria-label="Member Tabs"
          className="no-scrollbar flex gap-2 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onSelectTab("ALL")}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              activeTab === "ALL"
                ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
            }`}
          >
            All / Final Bill
          </button>

          {tripState.allPeople.map((person) => {
            const sum = tripState.summariesByPerson[person];
            const net = sum ? sum.netBalance : 0;
            const selected = activeTab === person;
            const isExtra = !isCoreMember(person);
            return (
              <button
                key={person}
                type="button"
                onClick={() => onSelectTab(person)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "border-sky-400 bg-sky-500/20 text-white"
                    : isExtra
                    ? "border-indigo-500/40 bg-indigo-950/35 text-slate-200 hover:border-indigo-400"
                    : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                }`}
              >
                {isExtra && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-indigo-400"
                    title="Extra trip friend"
                  />
                )}
                <span>{person}</span>
                <span
                  className={`font-mono text-[11px] font-bold ${
                    net > 0.01
                      ? "text-emerald-400"
                      : net < -0.01
                      ? "text-rose-400"
                      : "text-slate-500"
                  }`}
                >
                  {net > 0.01
                    ? `+${formatRupees(net)}`
                    : net < -0.01
                    ? formatRupees(net)
                    : "₹0"}
                </span>
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenFriendsModal}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-sky-500/55 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/20 hover:text-white"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>+ Friend / Tab</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
