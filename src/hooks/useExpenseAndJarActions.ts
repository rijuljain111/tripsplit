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

function resolveCustomSplitNames(rawText: string, knownPool: string[]): string[] {
  const byLower = new Map<string, string>();
  for (const member of knownPool) {
    const clean = member.trim();
    if (clean) byLower.set(clean.toLowerCase(), clean);
  }
  const seen = new Set<string>();
  const resolved: string[] = [];
  for (const part of rawText.split(/[\n,]+/)) {
    const clean = part.trim();
    if (!clean || clean.toLowerCase() === "all") continue;
    const canonical = byLower.get(clean.toLowerCase()) ?? clean;
    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      resolved.push(canonical);
    }
  }
  return resolved;
}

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
  const [useCustomSplit, setUseCustomSplit] = useState<boolean>(false);
  const [customSplitInput, setCustomSplitInput] = useState<string>("");
  const [adHocSplitNames, setAdHocSplitNames] = useState<string[]>([]);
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

  const pendingCustomSplitNames = useMemo(() => {
    if (!useCustomSplit || !customSplitInput.trim()) return [];
    return resolveCustomSplitNames(customSplitInput, [
      ...allMembers,
      ...adHocSplitNames,
      ...(useCustomPayer && effectivePaidBy ? [effectivePaidBy] : []),
    ]);
  }, [
    useCustomSplit,
    customSplitInput,
    allMembers,
    adHocSplitNames,
    useCustomPayer,
    effectivePaidBy,
  ]);

  const effectiveSelectedSplit = useMemo(() => {
    const seen = new Set(selectedSplit.map((m) => m.toLowerCase()));
    const merged = [...selectedSplit];
    for (const name of pendingCustomSplitNames) {
      const key = name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(name);
      }
    }
    return merged;
  }, [selectedSplit, pendingCustomSplitNames]);

  const livePreview = useMemo(() => {
    const parsedAmt = parseFloat(amountInput);
    return computeSplitPreview(parsedAmt, effectiveSelectedSplit.length);
  }, [amountInput, effectiveSelectedSplit.length]);

  const totalSavingsBalance = useMemo(
    () =>
      round2(savingsEntries.reduce((sum, item) => sum + Number(item.amount), 0)),
    [savingsEntries]
  );

  const splitChipCandidates = useMemo(() => {
    const seen = new Set<string>();
    const merged: string[] = [];
    const pushUnique = (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        merged.push(clean);
      }
    };
    for (const member of allMembers) pushUnique(member);
    if (useCustomPayer && effectivePaidBy.trim()) pushUnique(effectivePaidBy);
    for (const adHoc of adHocSplitNames) pushUnique(adHoc);
    return merged;
  }, [allMembers, effectivePaidBy, useCustomPayer, adHocSplitNames]);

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

  function toggleCustomSplit() {
    setUseCustomSplit((prev) => {
      if (prev) setCustomSplitInput("");
      return !prev;
    });
  }

  function clearSplitSelection() {
    setSelectedSplit([]);
    setAdHocSplitNames([]);
    setCustomSplitInput("");
  }

  function handleAddCustomSplitNames() {
    if (!isAdmin) return;
    const added = resolveCustomSplitNames(customSplitInput, [
      ...allMembers,
      ...adHocSplitNames,
      ...(useCustomPayer && effectivePaidBy ? [effectivePaidBy] : []),
    ]);
    if (added.length === 0) {
      setBannerError(
        "Type 1 or more person names to split with (e.g., Karan, Diya)."
      );
      return;
    }

    setBannerError(null);
    const knownLower = new Set(allMembers.map((m) => m.toLowerCase()));
    setAdHocSplitNames((prev) => {
      const seen = new Set(prev.map((m) => m.toLowerCase()));
      const next = [...prev];
      for (const name of added) {
        const lower = name.toLowerCase();
        if (!knownLower.has(lower) && !seen.has(lower)) {
          seen.add(lower);
          next.push(name);
        }
      }
      return next;
    });
    setSelectedSplit((prev) => {
      const seen = new Set(prev.map((m) => m.toLowerCase()));
      const next = [...prev];
      for (const name of added) {
        const lower = name.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          next.push(name);
        }
      }
      return next;
    });
    setCustomSplitInput("");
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
    if (effectiveSelectedSplit.length === 0) {
      setBannerError("Select or enter at least 1 person to split among.");
      return;
    }

    setBannerError(null);
    setSavingExpense(true);

    try {
      const { splitInfo, recordedJar } = await insertExpenseWithJar({
        description: cleanDesc,
        amount: numericAmt,
        paidBy: cleanPayer,
        splitBetween: effectiveSelectedSplit,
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
      if (adHocSplitNames.length > 0 || pendingCustomSplitNames.length > 0) {
        const regularLower = new Set(allMembers.map((m) => m.toLowerCase()));
        setSelectedSplit((prev) =>
          prev.filter((m) => regularLower.has(m.toLowerCase()))
        );
        setAdHocSplitNames([]);
      }
      setCustomSplitInput("");
      setUseCustomSplit(false);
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
    effectiveSelectedSplit,
    setSelectedSplit,
    splitChipCandidates,
    useCustomSplit,
    customSplitInput,
    setCustomSplitInput,
    pendingCustomSplitNames,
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
    toggleCustomSplit,
    handleAddCustomSplitNames,
    clearSplitSelection,
    handleAddExpense,
    handleAddAdvance,
    handleSettleTransfer,
    handleDeleteExpense,
    handleAddManualSavings,
    handleDistributeSavings,
    handleDeleteSavingsRow,
  };
}
