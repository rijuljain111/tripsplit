"use client";

import React, { useRef } from "react";
import { Users } from "lucide-react";
import { TripSplitHeader } from "@/components/TripSplitHeader";
import { ExpenseAndAdvanceCard } from "@/components/ExpenseAndAdvanceCard";
import { AllBillView } from "@/components/views/AllBillView";
import { PersonTabView } from "@/components/views/PersonTabView";
import {
  AuthModal,
  PresetsModal,
  SavingsJarDrawer,
} from "@/components/modals/AdminModals";
import { ExtraFriendsModal } from "@/components/modals/ExtraFriendsModal";
import { useTripSplitSync } from "@/hooks/useTripSplitSync";
import { useExpenseAndJarActions } from "@/hooks/useExpenseAndJarActions";
import { useExtraFriendsActions } from "@/hooks/useExtraFriendsActions";

export default function TripSplitApp() {
  const onLockCleanupRef = useRef<() => void>(() => {});
  const sync = useTripSplitSync(() => onLockCleanupRef.current());

  const actions = useExpenseAndJarActions({
    isAdmin: sync.isAdmin,
    session: sync.session,
    allMembers: sync.allMembers,
    extraFriends: sync.extraFriends,
    presets: sync.presets,
    savingsEntries: sync.savingsEntries,
    loadPublicData: sync.loadPublicData,
    loadAdminSavings: sync.loadAdminSavings,
    setBannerError: sync.setBannerError,
    notify: sync.notify,
  });

  const friendActions = useExtraFriendsActions({
    isAdmin: sync.isAdmin,
    allMembers: sync.allMembers,
    extraFriends: sync.extraFriends,
    presets: sync.presets,
    expenses: sync.expenses,
    activeTab: sync.activeTab,
    setActiveTab: sync.setActiveTab,
    setSelectedSplit: actions.setSelectedSplit,
    paidBy: actions.paidBy,
    setPaidBy: actions.setPaidBy,
    advFrom: actions.advFrom,
    setAdvFrom: actions.setAdvFrom,
    advTo: actions.advTo,
    setAdvTo: actions.setAdvTo,
    loadPublicData: sync.loadPublicData,
    setBannerError: sync.setBannerError,
    notify: sync.notify,
  });

  onLockCleanupRef.current = () => {
    actions.setShowSavingsDrawer(false);
    friendActions.closeAdminModals();
  };

  return (
    <div className="min-h-screen bg-slate-950 pb-20 text-slate-100">
      <TripSplitHeader
        realtimeLive={sync.realtimeLive}
        tripState={sync.tripState}
        isAdmin={sync.isAdmin}
        totalSavingsBalance={actions.totalSavingsBalance}
        extraFriendsCount={sync.extraFriends.length}
        activeTab={sync.activeTab}
        isCoreMember={sync.isCoreMember}
        onRefresh={() => void sync.loadPublicData()}
        onOpenSavingsDrawer={() => actions.setShowSavingsDrawer(true)}
        onOpenFriendsModal={friendActions.openFriendsModal}
        onOpenPresetsModal={friendActions.openPresetsModal}
        onSignOut={() => void sync.handleAdminSignOut()}
        onOpenAuthModal={() => {
          sync.setAuthMessage(null);
          sync.setShowAuthModal(true);
        }}
        onSelectTab={sync.setActiveTab}
      />

      <main className="mx-auto max-w-4xl space-y-5 px-3 pt-4 sm:px-5">
        {sync.bannerError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            <span>{sync.bannerError}</span>
            <button
              type="button"
              onClick={() => sync.setBannerError(null)}
              className="font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {sync.isAdmin ? (
          <ExpenseAndAdvanceCard
            entryMode={actions.entryMode}
            onChangeEntryMode={(mode) => {
              actions.setEntryMode(mode);
              sync.setBannerError(null);
            }}
            allMembers={sync.allMembers}
            hasExtraFriends={sync.extraFriends.length > 0}
            presets={sync.presets}
            description={actions.description}
            onChangeDescription={actions.setDescription}
            amountInput={actions.amountInput}
            onChangeAmountInput={actions.setAmountInput}
            paidBy={actions.paidBy}
            onChangePaidBy={actions.setPaidBy}
            useCustomPayer={actions.useCustomPayer}
            onToggleCustomPayer={() => {
              actions.setUseCustomPayer((v) => !v);
              if (actions.useCustomPayer) actions.setCustomPayerName("");
            }}
            customPayerName={actions.customPayerName}
            onChangeCustomPayerName={actions.setCustomPayerName}
            selectedSplit={actions.effectiveSelectedSplit}
            splitChipCandidates={actions.splitChipCandidates}
            useCustomSplit={actions.useCustomSplit}
            onToggleCustomSplit={actions.toggleCustomSplit}
            customSplitInput={actions.customSplitInput}
            onChangeCustomSplitInput={actions.setCustomSplitInput}
            onAddCustomSplitNames={actions.handleAddCustomSplitNames}
            pendingCustomSplitNames={actions.pendingCustomSplitNames}
            onApplyPreset={actions.applyPreset}
            onSelectAllMembers={() => actions.setSelectedSplit([...sync.allMembers])}
            onClearSplit={actions.clearSplitSelection}
            onToggleSplitMember={actions.toggleMemberInSplit}
            livePreview={actions.livePreview}
            savingExpense={actions.savingExpense}
            onSubmitExpense={(e) => void actions.handleAddExpense(e)}
            advFrom={actions.advFrom}
            onSelectAdvFrom={(member) => {
              actions.setAdvFrom(member);
              if (!actions.useCustomAdvTo && actions.advTo === member) {
                actions.setAdvTo(member === "Rijul" ? "Debajit" : "Rijul");
              }
            }}
            useCustomAdvFrom={actions.useCustomAdvFrom}
            onToggleCustomAdvFrom={() => {
              actions.setUseCustomAdvFrom((v) => !v);
              if (actions.useCustomAdvFrom) actions.setCustomAdvFromName("");
            }}
            customAdvFromName={actions.customAdvFromName}
            onChangeCustomAdvFromName={actions.setCustomAdvFromName}
            advTo={actions.advTo}
            onSelectAdvTo={(member) => {
              actions.setAdvTo(member);
              if (!actions.useCustomAdvFrom && actions.advFrom === member) {
                actions.setAdvFrom(member === "Debajit" ? "Rijul" : "Debajit");
              }
            }}
            useCustomAdvTo={actions.useCustomAdvTo}
            onToggleCustomAdvTo={() => {
              actions.setUseCustomAdvTo((v) => !v);
              if (actions.useCustomAdvTo) actions.setCustomAdvToName("");
            }}
            customAdvToName={actions.customAdvToName}
            onChangeCustomAdvToName={actions.setCustomAdvToName}
            advAmountInput={actions.advAmountInput}
            onChangeAdvAmountInput={actions.setAdvAmountInput}
            advNote={actions.advNote}
            onChangeAdvNote={actions.setAdvNote}
            effectiveAdvFrom={actions.effectiveAdvFrom}
            effectiveAdvTo={actions.effectiveAdvTo}
            savingAdvance={actions.savingAdvance}
            onSubmitAdvance={(e) => void actions.handleAddAdvance(e)}
            onOpenFriendsModal={friendActions.openFriendsModal}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-400" />
              <span>
                <strong>Live Read-Only View:</strong> Tap your name below to see
                your exact share, who you owe, and bill-by-bill history.
              </span>
            </div>
            <button
              type="button"
              onClick={() => sync.setShowAuthModal(true)}
              className="text-[11px] font-semibold text-slate-400 underline hover:text-white"
            >
              Rijul? Unlock Admin
            </button>
          </div>
        )}

        {sync.loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading live expenses from Supabase...
          </div>
        ) : sync.activeTab === "ALL" ? (
          <AllBillView
            tripState={sync.tripState}
            settlementMode={sync.settlementMode}
            onChangeSettlementMode={sync.setSettlementMode}
            displayedTransfers={sync.displayedTransfers}
            groupedPairwiseByCreditor={sync.groupedPairwiseByCreditor}
            isCoreMember={sync.isCoreMember}
            isAdmin={sync.isAdmin}
            settlingKey={actions.settlingKey}
            onSelectTab={sync.setActiveTab}
            onSettle={(from, to, amt) =>
              void actions.handleSettleTransfer(from, to, amt)
            }
            onDeleteExpense={(exp) => void actions.handleDeleteExpense(exp)}
          />
        ) : (
          sync.activePersonSummary && (
            <PersonTabView
              activePersonSummary={sync.activePersonSummary}
              tripState={sync.tripState}
              settlementMode={sync.settlementMode}
              onChangeSettlementMode={sync.setSettlementMode}
              displayedTransfers={sync.displayedTransfers}
              isAdmin={sync.isAdmin}
              settlingKey={actions.settlingKey}
              onSelectTab={sync.setActiveTab}
              onSettle={(from, to, amt) =>
                void actions.handleSettleTransfer(from, to, amt)
              }
              onDeleteExpense={(exp) => void actions.handleDeleteExpense(exp)}
            />
          )
        )}
      </main>

      {sync.showAuthModal && (
        <AuthModal
          authEmail={sync.authEmail}
          authPassword={sync.authPassword}
          authBusy={sync.authBusy}
          authMessage={sync.authMessage}
          onChangeEmail={sync.setAuthEmail}
          onChangePassword={sync.setAuthPassword}
          onSignIn={(e) => void sync.handleAdminSignIn(e)}
          onSignUp={() => void sync.handleAdminSignUp()}
          onClose={() => sync.setShowAuthModal(false)}
        />
      )}

      {sync.isAdmin && actions.showSavingsDrawer && (
        <SavingsJarDrawer
          totalSavingsBalance={actions.totalSavingsBalance}
          hasExtraFriends={sync.extraFriends.length > 0}
          allMembersCount={sync.allMembers.length}
          jarSplitMode={actions.jarSplitMode}
          onChangeJarSplitMode={actions.setJarSplitMode}
          jarDivisor={actions.jarDivisor}
          perPersonRefundFromJar={actions.perPersonRefundFromJar}
          distributedJarTotal={actions.distributedJarTotal}
          leftoverJarRupees={actions.leftoverJarRupees}
          savingJarBusy={actions.savingJarBusy}
          manualSavingsNote={actions.manualSavingsNote}
          manualSavingsAmt={actions.manualSavingsAmt}
          onChangeNote={actions.setManualSavingsNote}
          onChangeAmt={actions.setManualSavingsAmt}
          onAddManualSavings={(e) => void actions.handleAddManualSavings(e)}
          onDistributeSavings={(per, total, headcount) =>
            void actions.handleDistributeSavings(per, total, headcount)
          }
          onDeleteSavingsRow={(id) => void actions.handleDeleteSavingsRow(id)}
          savingsEntries={sync.savingsEntries}
          onClose={() => actions.setShowSavingsDrawer(false)}
        />
      )}

      {sync.isAdmin && friendActions.showPresetsModal && (
        <PresetsModal
          draftPresets={friendActions.draftPresets}
          allMembers={sync.allMembers}
          savingPresets={friendActions.savingPresets}
          onTogglePresetMember={friendActions.togglePresetMember}
          onSavePresets={() => void friendActions.handleSavePresets()}
          onClose={() => friendActions.setShowPresetsModal(false)}
        />
      )}

      {sync.isAdmin && friendActions.showFriendsModal && (
        <ExtraFriendsModal
          extraFriends={sync.extraFriends}
          summariesByPerson={sync.tripState.summariesByPerson}
          newFriendInput={friendActions.newFriendInput}
          onChangeNewFriendInput={friendActions.setNewFriendInput}
          includeNewInSplit={friendActions.includeNewInSplit}
          onChangeIncludeNewInSplit={friendActions.setIncludeNewInSplit}
          savingFriends={friendActions.savingFriends}
          editingFriend={friendActions.editingFriend}
          renameValue={friendActions.renameValue}
          onChangeRenameValue={friendActions.setRenameValue}
          onStartEditing={(name) => {
            friendActions.setEditingFriend(name);
            friendActions.setRenameValue(name);
          }}
          onCancelEditing={() => {
            friendActions.setEditingFriend(null);
            friendActions.setRenameValue("");
          }}
          onAddExtraFriends={(e) => void friendActions.handleAddExtraFriends(e)}
          onRenameExtraFriend={(oldName) =>
            void friendActions.handleRenameExtraFriend(oldName)
          }
          onRemoveExtraFriend={(name) =>
            void friendActions.handleRemoveExtraFriend(name)
          }
          onSelectTab={sync.setActiveTab}
          onClose={() => friendActions.setShowFriendsModal(false)}
        />
      )}

      {sync.toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-emerald-500/40 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-emerald-300 shadow-xl">
          {sync.toast}
        </div>
      )}
    </div>
  );
}
