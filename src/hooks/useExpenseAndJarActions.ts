"use client";

import { useMemo, useState } from "react";
import {
  computeSplitPreview,
  formatRupees,
  isAdvanceRow,
  round2,
} from "@/lib/settlement";
import {
  deleteExpenseRow,
  deleteSavingsEntry,
  insertExpenseWithJar,
  insertSavingsEntry,
  insertSettlementOrAdvance,
} from "@/lib/tripDbActions";
import { DEFAULT_PRESETS } from "@/components/TripSplitShared";
import {
  CORE_MEMBERS,
  type ExpenseRow,
  type SavingsEntry,
  type TripPreset,
} from "@/types/tripsplit";
import type { Session } from "@supabase/supabase-js";

/** Manages Add Expense, Record Advance, Settle/Delete, and Private Savings Jar forms & mutations. */
export function useExpenseAndJarActions(params: {
  isAdmin: boolean;
  session: Session | null;
  allMembers: string[];
  extraFriends: string[];
  presets: TripPreset[];
  savingsEntries: SavingsEntry[];
  loadPublicData: () => Promise<void>;
  loadAdminSavings: (s: Session | null) => Promise<void>;
  setBannerError: (msg: string | null) => void;
  notify: (msg: string) => void;
}) {
  const {
    isAdmin,
    session,
    allMembers,
    extraFriends,
    presets,
    savingsEntries,
    loadPublicData,
    loadAdminSavings,
    setBannerError,
    notify,
  } = params;

  const [entryMode, setEntryMode] = useState<"expense" | "advance">("expense");
  const [description, setDescription] = useState<string>("");
  const [amountInput, setAmountInput] = useState<string>("");
  const [paidBy, setPaidBy] = useState<string>("Rijul");
  const [useCustomPayer, setUseCustomPayer] = useState<boolean>(false);
  const [customPayerName, setCustomPayerName] = useState<string>("");
  const [selectedSplit, setSelectedSplit] = useState<string[]>(
    DEFAULT_PRESETS[0].members
  );
  const [savingExpense, setSavingExpense] = useState<boolean>(false);

  const [advFrom, setAdvFrom] = useState<string>("Debajit");
  const [useCustomAdvFrom, setUseCustomAdvFrom] = useState<boolean>(false);
  const [customAdvFromName, setCustomAdvFromName] = useState<string>("");
  const [advTo, setAdvTo] = useState<string>("Rijul");
  const [useCustomAdvTo, setUseCustomAdvTo] = useState<boolean>(false);
  const [customAdvToName, setCustomAdvToName] = useState<string>("");
  const [advAmountInput, setAdvAmountInput] = useState<string>("");
  const [advNote, setAdvNote] = useState<string>("");
  const [savingAdvance, setSavingAdvance] = useState<boolean>(false);

  const [settlingKey, setSettlingKey] = useState<string | null>(null);

  const [showSavingsDrawer, setShowSavingsDrawer] = useState<boolean>(false);
  const [manualSavingsNote, setManualSavingsNote] = useState<string>("");
  const [manualSavingsAmt, setManualSavingsAmt] = useState<string>("");
  const [savingJarBusy, setSavingJarBusy] = useState<boolean>(false);
  const [jarSplitMode, setJarSplitMode] = useState<"all" | "core8">("all");

  const effectivePaidBy = useMemo(
    () => (useCustomPayer ? customPayerName.trim() : paidBy),
    [useCustomPayer, customPayerName, paidBy]
  );

  const effectiveAdvFrom = useMemo(
    () => (useCustomAdvFrom ? customAdvFromName.trim() : advFrom),
    [useCustomAdvFrom, customAdvFromName, advFrom]
  );

  const effectiveAdvTo = useMemo(
    () => (useCustomAdvTo ? customAdvToName.trim() : advTo),
    [useCustomAdvTo, customAdvToName, advTo]
  );

  const livePreview = useMemo(() => {
    const parsedAmt = parseFloat(amountInput);
    return computeSplitPreview(parsedAmt, selectedSplit.length);
  }, [amountInput, selectedSplit.length]);

  const totalSavingsBalance = useMemo(
    () =>
      round2(savingsEntries.reduce((sum, item) => sum + Number(item.amount), 0)),
    [savingsEntries]
  );

  const splitChipCandidates = useMemo(() => {
    const base = [...allMembers];
    const extra = effectivePaidBy.trim();
    if (extra && !base.includes(extra) && useCustomPayer) {
      return [...base, extra];
    }
    return base;
  }, [allMembers, effectivePaidBy, useCustomPayer]);

  const jarDivisor =
    extraFriends.length > 0 && jarSplitMode === "all"
      ? allMembers.length
      : CORE_MEMBERS.length;
  const perPersonRefundFromJar =
    totalSavingsBalance >= jarDivisor
      ? Math.floor(totalSavingsBalance / jarDivisor)
      : 0;
  const distributedJarTotal = perPersonRefundFromJar * jarDivisor;
  const leftoverJarRupees = round2(totalSavingsBalance - distributedJarTotal);

  function applyPreset(presetId: string) {
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedSplit(found.members);
  }

  function toggleMemberInSplit(member: string) {
    setSelectedSplit((prev) =>
      prev.includes(member)
        ? prev.filter((m) => m !== member)
        : [...prev, member]
    );
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || savingExpense) return;

    const cleanDesc = description.trim();
    const numericAmt = round2(parseFloat(amountInput));
    const cleanPayer = effectivePaidBy.trim();

    if (!cleanDesc) {
      setBannerError("Enter what the expense was for.");
      return;
    }
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      setBannerError("Enter a valid amount greater than ₹0.");
      return;
    }
    if (!cleanPayer) {
      setBannerError("Select or enter who paid.");
      return;
    }
    if (selectedSplit.length === 0) {
      setBannerError("Select at least 1 friend to split among.");
      return;
    }

    setBannerError(null);
    setSavingExpense(true);

    try {
      const { splitInfo, recordedJar } = await insertExpenseWithJar({
        description: cleanDesc,
        amount: numericAmt,
        paidBy: cleanPayer,
        splitBetween: selectedSplit,
      });
      if (recordedJar) {
        await loadAdminSavings(session);
      }

      await loadPublicData();
      setDescription("");
      setAmountInput("");
      if (useCustomPayer) {
        setCustomPayerName("");
        setUseCustomPayer(false);
        setPaidBy("Rijul");
      }
      notify(
        splitInfo.surplusForSavings > 0
          ? `Saved! ${formatRupees(
              splitInfo.perPersonCharge
            )}/person (+${formatRupees(
              splitInfo.surplusForSavings
            )} into Secret Savings Jar)`
          : `Saved "${cleanDesc}" (${formatRupees(
              splitInfo.perPersonCharge
            )}/person)`
      );
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Could not save expense."
      );
    } finally {
      setSavingExpense(false);
    }
  }

  async function handleAddAdvance(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || savingAdvance) return;

    const cleanFrom = effectiveAdvFrom.trim();
    const cleanTo = effectiveAdvTo.trim();
    const numericAmt = round2(parseFloat(advAmountInput));
    const cleanNote = advNote.trim();

    if (!cleanFrom) {
      setBannerError("Select or enter which friend is paying the advance.");
      return;
    }
    if (!cleanTo) {
      setBannerError("Select or enter who is receiving the advance.");
      return;
    }
    if (cleanFrom.toLowerCase() === cleanTo.toLowerCase()) {
      setBannerError("Sender and receiver cannot be the same person.");
      return;
    }
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      setBannerError("Enter a valid advance amount greater than ₹0.");
      return;
    }

    setBannerError(null);
    setSavingAdvance(true);

    try {
      const desc = cleanNote ? `Advance: ${cleanNote}` : "Advance";
      await insertSettlementOrAdvance({
        description: desc,
        amount: numericAmt,
        paidBy: cleanFrom,
        recipient: cleanTo,
      });

      await loadPublicData();
      setAdvAmountInput("");
      setAdvNote("");
      if (useCustomAdvFrom) {
        setCustomAdvFromName("");
        setUseCustomAdvFrom(false);
        setAdvFrom("Debajit");
      }
      if (useCustomAdvTo) {
        setCustomAdvToName("");
        setUseCustomAdvTo(false);
        setAdvTo("Rijul");
      }
      notify(
        `Advance saved: ${cleanFrom} paid ${cleanTo} ${formatRupees(numericAmt)}`
      );
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Could not save advance."
      );
    } finally {
      setSavingAdvance(false);
    }
  }

  async function handleSettleTransfer(from: string, to: string, amount: number) {
    if (!isAdmin || settlingKey) return;
    const key = `${from}->${to}`;
    setSettlingKey(key);
    setBannerError(null);

    try {
      await insertSettlementOrAdvance({
        description: "Settlement",
        amount,
        paidBy: from,
        recipient: to,
      });
      await loadPublicData();
      notify(`Settled: ${from} paid ${to} ${formatRupees(amount)}`);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Could not record settlement."
      );
    } finally {
      setSettlingKey(null);
    }
  }

  async function handleDeleteExpense(exp: ExpenseRow) {
    if (!isAdmin) return;
    const isAdv = isAdvanceRow(exp);
    const promptMsg = isAdv
      ? `Delete advance of ${formatRupees(exp.amount)} (${exp.paid_by} → ${
          exp.split_between[0] || "?"
        })? All balances will recalculate immediately.`
      : `Delete "${exp.description}" (${formatRupees(
          exp.amount
        )}) paid by ${exp.paid_by}? Any linked rounding surplus in your Savings Jar will also be removed automatically.`;
    if (!window.confirm(promptMsg)) return;

    setBannerError(null);
    try {
      await deleteExpenseRow(exp.id);
      await Promise.all([loadPublicData(), loadAdminSavings(session)]);
      notify(isAdv ? "Advance removed." : "Expense deleted.");
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Could not delete entry."
      );
    }
  }

  async function handleAddManualSavings(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || savingJarBusy) return;
    const amt = round2(parseFloat(manualSavingsAmt));
    const note = manualSavingsNote.trim();
    if (!note || !Number.isFinite(amt) || amt <= 0) return;

    setSavingJarBusy(true);
    try {
      await insertSavingsEntry({ entryType: "manual_add", note, amount: amt });
      setManualSavingsNote("");
      setManualSavingsAmt("");
      await loadAdminSavings(session);
      notify(`Added ${formatRupees(amt)} to Secret Savings Jar.`);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to add savings."
      );
    } finally {
      setSavingJarBusy(false);
    }
  }

  async function handleDistributeSavings(
    perFriendShare: number,
    totalReturned: number,
    headcount: number
  ) {
    if (!isAdmin || savingJarBusy || totalReturned <= 0) return;
    const ok = window.confirm(
      `Record distributing ${formatRupees(
        totalReturned
      )} (${formatRupees(
        perFriendShare
      )} each × ${headcount} friends) back from the Savings Jar?`
    );
    if (!ok) return;

    setSavingJarBusy(true);
    try {
      await insertSavingsEntry({
        entryType: "payout",
        note: `End-of-trip split back to ${headcount} friends (${formatRupees(
          perFriendShare
        )} each)`,
        amount: -round2(totalReturned),
      });
      await loadAdminSavings(session);
      notify("Savings Jar payout recorded!");
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to record payout."
      );
    } finally {
      setSavingJarBusy(false);
    }
  }

  async function handleDeleteSavingsRow(id: string) {
    if (!isAdmin) return;
    try {
      await deleteSavingsEntry(id);
      await loadAdminSavings(session);
      notify("Savings entry removed.");
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to delete savings entry."
      );
    }
  }

  return {
    entryMode,
    setEntryMode,
    description,
    setDescription,
    amountInput,
    setAmountInput,
    paidBy,
    setPaidBy,
    useCustomPayer,
    setUseCustomPayer,
    customPayerName,
    setCustomPayerName,
    selectedSplit,
    setSelectedSplit,
    splitChipCandidates,
    livePreview,
    savingExpense,
    advFrom,
    setAdvFrom,
    useCustomAdvFrom,
    setUseCustomAdvFrom,
    customAdvFromName,
    setCustomAdvFromName,
    advTo,
    setAdvTo,
    useCustomAdvTo,
    setUseCustomAdvTo,
    customAdvToName,
    setCustomAdvToName,
    advAmountInput,
    setAdvAmountInput,
    advNote,
    setAdvNote,
    effectiveAdvFrom,
    effectiveAdvTo,
    savingAdvance,
    settlingKey,
    showSavingsDrawer,
    setShowSavingsDrawer,
    manualSavingsNote,
    setManualSavingsNote,
    manualSavingsAmt,
    setManualSavingsAmt,
    savingJarBusy,
    jarSplitMode,
    setJarSplitMode,
    totalSavingsBalance,
    jarDivisor,
    perPersonRefundFromJar,
    distributedJarTotal,
    leftoverJarRupees,
    applyPreset,
    toggleMemberInSplit,
    handleAddExpense,
    handleAddAdvance,
    handleSettleTransfer,
    handleDeleteExpense,
    handleAddManualSavings,
    handleDistributeSavings,
    handleDeleteSavingsRow,
  };
}
