"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  IndianRupee,
  Lock,
  LogOut,
  PiggyBank,
  RefreshCw,
  SlidersHorizontal,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import {
  computeSplitPreview,
  computeTripState,
  formatRupees,
  isAdvanceRow,
  round2,
} from "@/lib/settlement";
import {
  ADMIN_EMAIL,
  getSupabaseClient,
  isAdminSession,
  isSupabaseConfigured,
} from "@/lib/supabaseClient";
import {
  deleteExpenseRow,
  deleteSavingsEntry,
  insertExpenseWithJar,
  insertSavingsEntry,
  insertSettlementOrAdvance,
  persistExtraFriendsRow,
  renameFriendAcrossExpenses,
  updatePresetsBatch,
} from "@/lib/tripDbActions";
import { DEFAULT_PRESETS } from "@/components/TripSplitShared";
import { ExpenseAndAdvanceCard } from "@/components/ExpenseAndAdvanceCard";
import { AllBillView } from "@/components/views/AllBillView";
import { PersonTabView } from "@/components/views/PersonTabView";
import {
  AuthModal,
  PresetsModal,
  SavingsJarDrawer,
} from "@/components/modals/AdminModals";
import { ExtraFriendsModal } from "@/components/modals/ExtraFriendsModal";
import {
  CORE_MEMBERS,
  EXTRA_FRIENDS_ROW_ID,
  type ExpenseRow,
  type SavingsEntry,
  type TripPreset,
} from "@/types/tripsplit";
import type { Session } from "@supabase/supabase-js";

export default function TripSplitApp() {
  const configured = isSupabaseConfigured();

  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [presets, setPresets] = useState<TripPreset[]>(DEFAULT_PRESETS);
  const [extraFriends, setExtraFriends] = useState<string[]>([]);
  const [savingsEntries, setSavingsEntries] = useState<SavingsEntry[]>([]);

  const [session, setSession] = useState<Session | null>(null);
  const isAdmin = isAdminSession(session);

  const [loading, setLoading] = useState<boolean>(true);
  const [realtimeLive, setRealtimeLive] = useState<boolean>(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Navigation Tab ("ALL" or member name) & Settlement display mode
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [settlementMode, setSettlementMode] = useState<
    "pairwise" | "simplified"
  >("pairwise");

  // Add Expense / Advance form state (Admin only)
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

  // Advance / Pre-Payment form state (Admin only)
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

  // Admin Unlock Modal
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authEmail, setAuthEmail] = useState<string>(ADMIN_EMAIL);
  const [authPassword, setAuthPassword] = useState<string>("");
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  // Private Savings Folder Drawer (Admin only)
  const [showSavingsDrawer, setShowSavingsDrawer] = useState<boolean>(false);
  const [manualSavingsNote, setManualSavingsNote] = useState<string>("");
  const [manualSavingsAmt, setManualSavingsAmt] = useState<string>("");
  const [savingJarBusy, setSavingJarBusy] = useState<boolean>(false);
  const [jarSplitMode, setJarSplitMode] = useState<"all" | "core8">("all");

  // Edit Presets Modal (Admin only)
  const [showPresetsModal, setShowPresetsModal] = useState<boolean>(false);
  const [draftPresets, setDraftPresets] =
    useState<TripPreset[]>(DEFAULT_PRESETS);
  const [savingPresets, setSavingPresets] = useState<boolean>(false);

  // Manage Extra Friends & Individual Tabs Modal (Admin only)
  const [showFriendsModal, setShowFriendsModal] = useState<boolean>(false);
  const [newFriendInput, setNewFriendInput] = useState<string>("");
  const [includeNewInSplit, setIncludeNewInSplit] = useState<boolean>(true);
  const [savingFriends, setSavingFriends] = useState<boolean>(false);
  const [editingFriend, setEditingFriend] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState<string>("");

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  }

  async function loadPublicData() {
    if (!configured) {
      setBannerError("Supabase environment variables are missing.");
      setLoading(false);
      return;
    }
    const supabase = getSupabaseClient();
    const [expRes, presetRes] = await Promise.all([
      supabase
        .from("expenses")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase.from("trip_presets").select("*"),
    ]);

    if (expRes.error) {
      setBannerError(expRes.error.message);
    } else if (expRes.data) {
      setExpenses(
        expRes.data.map((r) => ({
          ...(r as ExpenseRow),
          amount: Number(r.amount) || 0,
          split_between: Array.isArray(r.split_between) ? r.split_between : [],
        }))
      );
    }

    if (!presetRes.error && presetRes.data) {
      const rows = presetRes.data as TripPreset[];
      const extraRow = rows.find((r) => r.id === EXTRA_FRIENDS_ROW_ID);
      const cleanExtras = Array.isArray(extraRow?.members)
        ? Array.from(
            new Set(
              extraRow.members
                .map((m) => m.trim())
                .filter(
                  (m) =>
                    m &&
                    m.toLowerCase() !== "all" &&
                    !(CORE_MEMBERS as readonly string[]).some(
                      (c) => c.toLowerCase() === m.toLowerCase()
                    )
                )
            )
          )
        : [];
      setExtraFriends(cleanExtras);

      const groupRows = rows.filter((r) => r.id !== EXTRA_FRIENDS_ROW_ID);
      if (groupRows.length > 0) {
        const order = ["borivali_4", "mumbai_6", "iitb_8"];
        const normalized = groupRows.sort(
          (a, b) => order.indexOf(a.id) - order.indexOf(b.id)
        );
        setPresets(normalized);
        setDraftPresets(normalized);
      }
    }
    setLoading(false);
  }

  async function loadAdminSavings(activeSession: Session | null) {
    if (!configured || !isAdminSession(activeSession)) {
      setSavingsEntries([]);
      return;
    }
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("savings_ledger")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) {
      setSavingsEntries(
        data.map((row) => ({
          ...(row as SavingsEntry),
          amount: Number(row.amount) || 0,
        }))
      );
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-fatal in dev/unsupported contexts
      });
    }

    if (!configured) {
      setLoading(false);
      return;
    }

    const supabase = getSupabaseClient();

    void (async () => {
      const { data } = await supabase.auth.getSession();
      setSession(data.session ?? null);
      await loadPublicData();
      if (isAdminSession(data.session ?? null)) {
        await loadAdminSavings(data.session ?? null);
      }
    })();

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (isAdminSession(nextSession)) {
        void loadAdminSavings(nextSession);
      } else {
        setSavingsEntries([]);
        setShowSavingsDrawer(false);
        setShowPresetsModal(false);
        setShowFriendsModal(false);
      }
    });

    const channel = supabase
      .channel("tripsplit-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "expenses" },
        () => {
          void loadPublicData();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trip_presets" },
        () => {
          void loadPublicData();
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    const onFocus = () => {
      void loadPublicData();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      window.removeEventListener("focus", onFocus);
      authSub.unsubscribe();
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured]);

  const allMembers = useMemo(
    () => [...CORE_MEMBERS, ...extraFriends],
    [extraFriends]
  );

  const isCoreMember = (name: string) =>
    (CORE_MEMBERS as readonly string[]).includes(name);

  const tripState = useMemo(
    () => computeTripState(expenses, extraFriends),
    [expenses, extraFriends]
  );

  useEffect(() => {
    if (activeTab !== "ALL" && !tripState.allPeople.includes(activeTab)) {
      setActiveTab("ALL");
    }
  }, [activeTab, tripState.allPeople]);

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

  async function handleAdminSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setAuthBusy(true);
    setAuthMessage(null);

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: authEmail.trim(),
      password: authPassword,
    });
    setAuthBusy(false);

    if (error) {
      setAuthMessage(error.message);
      return;
    }
    if (!isAdminSession(data.session)) {
      await supabase.auth.signOut();
      setAuthMessage(
        `Signed-in account (${data.user?.email || "unknown"}) is not the Trip Admin (${ADMIN_EMAIL}). Switching back to View Only.`
      );
      return;
    }
    setAuthPassword("");
    setShowAuthModal(false);
    notify("Admin unlocked! You can now add, settle & open Savings Jar.");
  }

  async function handleAdminSignUp() {
    if (!configured) return;
    if (authEmail.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      setAuthMessage(
        `Only ${ADMIN_EMAIL} is authorized as Admin in database RLS.`
      );
      return;
    }
    if (authPassword.length < 6) {
      setAuthMessage("Use a password of at least 6 characters.");
      return;
    }
    setAuthBusy(true);
    setAuthMessage(null);

    const supabase = getSupabaseClient();
    const redirectTo =
      typeof window !== "undefined" ? window.location.origin : undefined;
    const { data, error } = await supabase.auth.signUp({
      email: authEmail.trim(),
      password: authPassword,
      options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
    });
    setAuthBusy(false);

    if (error) {
      setAuthMessage(error.message);
      return;
    }
    if (data.session && isAdminSession(data.session)) {
      setAuthPassword("");
      setShowAuthModal(false);
      notify("Admin account created & unlocked!");
      return;
    }
    setAuthMessage(
      "Admin account created! Click the link in your Gmail to verify (even if it redirects to localhost cleanly), then click Unlock Admin."
    );
  }

  async function handleAdminSignOut() {
    if (!configured) return;
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    notify("Locked back to View Only mode.");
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

  async function handleSavePresets() {
    if (!isAdmin || savingPresets) return;
    for (const p of draftPresets) {
      if (!p.members || p.members.length === 0) {
        setBannerError(`Preset "${p.label}" must keep at least 1 member.`);
        return;
      }
    }

    setSavingPresets(true);
    setBannerError(null);
    try {
      await updatePresetsBatch(draftPresets);
      await loadPublicData();
      setShowPresetsModal(false);
      notify("Presets updated across all phones!");
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to save presets."
      );
    } finally {
      setSavingPresets(false);
    }
  }

  async function handleAddExtraFriends(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || savingFriends) return;

    const rawNames = newFriendInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawNames.length === 0) {
      setBannerError("Enter 1 or more friend names (separated by commas).");
      return;
    }

    const existingLower = new Set(allMembers.map((m) => m.toLowerCase()));
    existingLower.add("all");
    const additions: string[] = [];
    const skipped: string[] = [];

    for (const candidate of rawNames) {
      const lower = candidate.toLowerCase();
      if (existingLower.has(lower)) {
        skipped.push(candidate);
        continue;
      }
      existingLower.add(lower);
      additions.push(candidate);
    }

    if (additions.length === 0) {
      setBannerError(
        `Already in TripSplit or reserved: ${skipped.join(", ")}`
      );
      return;
    }

    setSavingFriends(true);
    setBannerError(null);
    try {
      const nextExtras = [...extraFriends, ...additions];
      await persistExtraFriendsRow(nextExtras);
      await loadPublicData();
      if (includeNewInSplit) {
        setSelectedSplit((prev) => Array.from(new Set([...prev, ...additions])));
      }
      setNewFriendInput("");
      notify(
        `Added ${additions.join(", ")} (${
          additions.length === 1 ? "new tab" : `${additions.length} new tabs`
        } synced!)`
      );
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to add extra friends."
      );
    } finally {
      setSavingFriends(false);
    }
  }

  async function handleRemoveExtraFriend(name: string) {
    if (!isAdmin || savingFriends) return;
    const hasBills = expenses.some(
      (exp) => exp.paid_by === name || (exp.split_between || []).includes(name)
    );
    const msg = hasBills
      ? `"${name}" already has bills in this trip. Remove them from quick Split/Paid By buttons and presets? (Their tab stays visible until their bills are deleted.)`
      : `Remove "${name}" and their tab across all phones?`;
    if (!window.confirm(msg)) return;

    setSavingFriends(true);
    setBannerError(null);
    try {
      const nextExtras = extraFriends.filter((f) => f !== name);
      const changedPresets = presets
        .filter((p) => p.members.includes(name))
        .map((p) => ({
          ...p,
          members: p.members.filter((m) => m !== name),
        }));
      await persistExtraFriendsRow(nextExtras, changedPresets);
      await loadPublicData();
      setSelectedSplit((prev) => prev.filter((m) => m !== name));
      if (paidBy === name) setPaidBy("Rijul");
      if (advFrom === name) setAdvFrom("Debajit");
      if (advTo === name) setAdvTo("Rijul");
      if (editingFriend === name) {
        setEditingFriend(null);
        setRenameValue("");
      }
      notify(`Removed ${name} from active friends.`);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to remove friend."
      );
    } finally {
      setSavingFriends(false);
    }
  }

  async function handleRenameExtraFriend(oldName: string) {
    if (!isAdmin || savingFriends) return;
    const cleanNew = renameValue.trim();
    if (!cleanNew || cleanNew === oldName) {
      setEditingFriend(null);
      return;
    }
    if (cleanNew.toLowerCase() === "all") {
      setBannerError('"All" is a reserved tab name.');
      return;
    }
    const collision = allMembers.some(
      (m) => m !== oldName && m.toLowerCase() === cleanNew.toLowerCase()
    );
    if (collision) {
      setBannerError(`"${cleanNew}" already exists in TripSplit.`);
      return;
    }

    setSavingFriends(true);
    setBannerError(null);
    try {
      const nextExtras = extraFriends.map((f) => (f === oldName ? cleanNew : f));
      const changedPresets = presets
        .filter((p) => p.members.includes(oldName))
        .map((p) => ({
          ...p,
          members: p.members.map((m) => (m === oldName ? cleanNew : m)),
        }));
      await persistExtraFriendsRow(nextExtras, changedPresets);
      await renameFriendAcrossExpenses(expenses, oldName, cleanNew);
      await loadPublicData();
      setSelectedSplit((prev) =>
        prev.map((m) => (m === oldName ? cleanNew : m))
      );
      if (paidBy === oldName) setPaidBy(cleanNew);
      if (advFrom === oldName) setAdvFrom(cleanNew);
      if (advTo === oldName) setAdvTo(cleanNew);
      if (activeTab === oldName) setActiveTab(cleanNew);
      setEditingFriend(null);
      setRenameValue("");
      notify(`Renamed ${oldName} → ${cleanNew}!`);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to rename friend."
      );
    } finally {
      setSavingFriends(false);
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

  const activePersonSummary =
    activeTab !== "ALL" ? tripState.summariesByPerson[activeTab] ?? null : null;

  const displayedTransfers =
    settlementMode === "pairwise"
      ? tripState.pairwiseTransfers
      : tripState.settlements;

  const groupedPairwiseByCreditor = useMemo(() => {
    const order = tripState.allPeople;
    const map = new Map<string, typeof tripState.pairwiseTransfers>();
    for (const tx of tripState.pairwiseTransfers) {
      const list = map.get(tx.to) ?? [];
      list.push(tx);
      map.set(tx.to, list);
    }
    return Array.from(map.entries()).sort(
      (a, b) => order.indexOf(a[0]) - order.indexOf(b[0])
    );
  }, [tripState.allPeople, tripState.pairwiseTransfers]);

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

  return (
    <div className="min-h-screen bg-slate-950 pb-20 text-slate-100">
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
                      realtimeLive ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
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
              onClick={() => void loadPublicData()}
              aria-label="Refresh expenses"
              className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:border-slate-700 hover:text-white"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowSavingsDrawer(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                >
                  <PiggyBank className="h-3.5 w-3.5" />
                  <span>{formatRupees(totalSavingsBalance)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingFriend(null);
                    setShowFriendsModal(true);
                  }}
                  aria-label="Add or manage extra friends and tabs"
                  title="Add or manage extra friends & tabs"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:border-sky-500/50 hover:text-white"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Friends</span>
                  {extraFriends.length > 0 && (
                    <span className="rounded-full bg-sky-500/20 px-1.5 text-[10px] font-bold text-sky-300">
                      +{extraFriends.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftPresets(
                      presets.map((p) => ({ ...p, members: [...p.members] }))
                    );
                    setShowPresetsModal(true);
                  }}
                  aria-label="Edit group presets"
                  className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:border-slate-700 hover:text-white"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleAdminSignOut()}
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
                onClick={() => {
                  setAuthMessage(null);
                  setShowAuthModal(true);
                }}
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
              onClick={() => setActiveTab("ALL")}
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
                  onClick={() => setActiveTab(person)}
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
                onClick={() => {
                  setEditingFriend(null);
                  setShowFriendsModal(true);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-sky-500/55 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/20 hover:text-white"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>+ Friend / Tab</span>
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-3 pt-4 sm:px-5">
        {bannerError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {isAdmin ? (
          <ExpenseAndAdvanceCard
            entryMode={entryMode}
            onChangeEntryMode={(mode) => {
              setEntryMode(mode);
              setBannerError(null);
            }}
            allMembers={allMembers}
            hasExtraFriends={extraFriends.length > 0}
            presets={presets}
            description={description}
            onChangeDescription={setDescription}
            amountInput={amountInput}
            onChangeAmountInput={setAmountInput}
            paidBy={paidBy}
            onChangePaidBy={setPaidBy}
            useCustomPayer={useCustomPayer}
            onToggleCustomPayer={() => {
              setUseCustomPayer((v) => !v);
              if (useCustomPayer) setCustomPayerName("");
            }}
            customPayerName={customPayerName}
            onChangeCustomPayerName={setCustomPayerName}
            selectedSplit={selectedSplit}
            splitChipCandidates={splitChipCandidates}
            onApplyPreset={applyPreset}
            onSelectAllMembers={() => setSelectedSplit([...allMembers])}
            onClearSplit={() => setSelectedSplit([])}
            onToggleSplitMember={toggleMemberInSplit}
            livePreview={livePreview}
            savingExpense={savingExpense}
            onSubmitExpense={(e) => void handleAddExpense(e)}
            advFrom={advFrom}
            onSelectAdvFrom={(member) => {
              setAdvFrom(member);
              if (!useCustomAdvTo && advTo === member) {
                setAdvTo(member === "Rijul" ? "Debajit" : "Rijul");
              }
            }}
            useCustomAdvFrom={useCustomAdvFrom}
            onToggleCustomAdvFrom={() => {
              setUseCustomAdvFrom((v) => !v);
              if (useCustomAdvFrom) setCustomAdvFromName("");
            }}
            customAdvFromName={customAdvFromName}
            onChangeCustomAdvFromName={setCustomAdvFromName}
            advTo={advTo}
            onSelectAdvTo={(member) => {
              setAdvTo(member);
              if (!useCustomAdvFrom && advFrom === member) {
                setAdvFrom(member === "Debajit" ? "Rijul" : "Debajit");
              }
            }}
            useCustomAdvTo={useCustomAdvTo}
            onToggleCustomAdvTo={() => {
              setUseCustomAdvTo((v) => !v);
              if (useCustomAdvTo) setCustomAdvToName("");
            }}
            customAdvToName={customAdvToName}
            onChangeCustomAdvToName={setCustomAdvToName}
            advAmountInput={advAmountInput}
            onChangeAdvAmountInput={setAdvAmountInput}
            advNote={advNote}
            onChangeAdvNote={setAdvNote}
            effectiveAdvFrom={effectiveAdvFrom}
            effectiveAdvTo={effectiveAdvTo}
            savingAdvance={savingAdvance}
            onSubmitAdvance={(e) => void handleAddAdvance(e)}
            onOpenFriendsModal={() => {
              setEditingFriend(null);
              setShowFriendsModal(true);
            }}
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
              onClick={() => setShowAuthModal(true)}
              className="text-[11px] font-semibold text-slate-400 underline hover:text-white"
            >
              Rijul? Unlock Admin
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading live expenses from Supabase...
          </div>
        ) : activeTab === "ALL" ? (
          <AllBillView
            tripState={tripState}
            settlementMode={settlementMode}
            onChangeSettlementMode={setSettlementMode}
            displayedTransfers={displayedTransfers}
            groupedPairwiseByCreditor={groupedPairwiseByCreditor}
            isCoreMember={isCoreMember}
            isAdmin={isAdmin}
            settlingKey={settlingKey}
            onSelectTab={setActiveTab}
            onSettle={(from, to, amt) => void handleSettleTransfer(from, to, amt)}
            onDeleteExpense={(exp) => void handleDeleteExpense(exp)}
          />
        ) : (
          activePersonSummary && (
            <PersonTabView
              activePersonSummary={activePersonSummary}
              tripState={tripState}
              settlementMode={settlementMode}
              onChangeSettlementMode={setSettlementMode}
              displayedTransfers={displayedTransfers}
              isAdmin={isAdmin}
              settlingKey={settlingKey}
              onSelectTab={setActiveTab}
              onSettle={(from, to, amt) =>
                void handleSettleTransfer(from, to, amt)
              }
              onDeleteExpense={(exp) => void handleDeleteExpense(exp)}
            />
          )
        )}
      </main>

      {showAuthModal && (
        <AuthModal
          authEmail={authEmail}
          authPassword={authPassword}
          authBusy={authBusy}
          authMessage={authMessage}
          onChangeEmail={setAuthEmail}
          onChangePassword={setAuthPassword}
          onSignIn={(e) => void handleAdminSignIn(e)}
          onSignUp={() => void handleAdminSignUp()}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {isAdmin && showSavingsDrawer && (
        <SavingsJarDrawer
          totalSavingsBalance={totalSavingsBalance}
          hasExtraFriends={extraFriends.length > 0}
          allMembersCount={allMembers.length}
          jarSplitMode={jarSplitMode}
          onChangeJarSplitMode={setJarSplitMode}
          jarDivisor={jarDivisor}
          perPersonRefundFromJar={perPersonRefundFromJar}
          distributedJarTotal={distributedJarTotal}
          leftoverJarRupees={leftoverJarRupees}
          savingJarBusy={savingJarBusy}
          manualSavingsNote={manualSavingsNote}
          manualSavingsAmt={manualSavingsAmt}
          onChangeNote={setManualSavingsNote}
          onChangeAmt={setManualSavingsAmt}
          onAddManualSavings={(e) => void handleAddManualSavings(e)}
          onDistributeSavings={(per, total, headcount) =>
            void handleDistributeSavings(per, total, headcount)
          }
          onDeleteSavingsRow={(id) => void handleDeleteSavingsRow(id)}
          savingsEntries={savingsEntries}
          onClose={() => setShowSavingsDrawer(false)}
        />
      )}

      {isAdmin && showPresetsModal && (
        <PresetsModal
          draftPresets={draftPresets}
          allMembers={allMembers}
          savingPresets={savingPresets}
          onTogglePresetMember={(presetId, member) =>
            setDraftPresets((prev) =>
              prev.map((p) => {
                if (p.id !== presetId) return p;
                const active = p.members.includes(member);
                const nextMembers = active
                  ? p.members.filter((m) => m !== member)
                  : [...p.members, member];
                return { ...p, members: nextMembers };
              })
            )
          }
          onSavePresets={() => void handleSavePresets()}
          onClose={() => setShowPresetsModal(false)}
        />
      )}

      {isAdmin && showFriendsModal && (
        <ExtraFriendsModal
          extraFriends={extraFriends}
          summariesByPerson={tripState.summariesByPerson}
          newFriendInput={newFriendInput}
          onChangeNewFriendInput={setNewFriendInput}
          includeNewInSplit={includeNewInSplit}
          onChangeIncludeNewInSplit={setIncludeNewInSplit}
          savingFriends={savingFriends}
          editingFriend={editingFriend}
          renameValue={renameValue}
          onChangeRenameValue={setRenameValue}
          onStartEditing={(name) => {
            setEditingFriend(name);
            setRenameValue(name);
          }}
          onCancelEditing={() => {
            setEditingFriend(null);
            setRenameValue("");
          }}
          onAddExtraFriends={(e) => void handleAddExtraFriends(e)}
          onRenameExtraFriend={(oldName) =>
            void handleRenameExtraFriend(oldName)
          }
          onRemoveExtraFriend={(name) => void handleRemoveExtraFriend(name)}
          onSelectTab={setActiveTab}
          onClose={() => setShowFriendsModal(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-emerald-500/40 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-emerald-300 shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
