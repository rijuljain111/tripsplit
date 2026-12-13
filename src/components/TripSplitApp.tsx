"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  HandCoins,
  History,
  IndianRupee,
  Lock,
  LogOut,
  PiggyBank,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  computeSplitPreview,
  computeTripState,
  formatRupees,
  getAdvanceNote,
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
  CORE_MEMBERS,
  type ExpenseRow,
  type SavingsEntry,
  type TripPreset,
} from "@/types/tripsplit";
import type { Session } from "@supabase/supabase-js";

const DEFAULT_PRESETS: TripPreset[] = [
  {
    id: "borivali_4",
    label: "Borivali 4 (House)",
    members: ["Rijul", "Debajit", "Rishabh", "Ruchita"],
  },
  {
    id: "mumbai_6",
    label: "Mumbai 6 (City)",
    members: ["Rijul", "Debajit", "Rishabh", "Ruchita", "Hetika", "Heet"],
  },
  {
    id: "iitb_8",
    label: "IIT Bombay 8 (All)",
    members: [...CORE_MEMBERS],
  },
];

function shortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function TripSplitApp() {
  const configured = isSupabaseConfigured();

  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [presets, setPresets] = useState<TripPreset[]>(DEFAULT_PRESETS);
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

  // Edit Presets Modal (Admin only)
  const [showPresetsModal, setShowPresetsModal] = useState<boolean>(false);
  const [draftPresets, setDraftPresets] =
    useState<TripPreset[]>(DEFAULT_PRESETS);
  const [savingPresets, setSavingPresets] = useState<boolean>(false);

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

    if (!presetRes.error && presetRes.data && presetRes.data.length > 0) {
      const order = ["borivali_4", "mumbai_6", "iitb_8"];
      const normalized = (presetRes.data as TripPreset[]).sort(
        (a, b) => order.indexOf(a.id) - order.indexOf(b.id)
      );
      setPresets(normalized);
      setDraftPresets(normalized);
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

  const tripState = useMemo(() => computeTripState(expenses), [expenses]);

  const effectivePaidBy = useMemo(() => {
    if (useCustomPayer) {
      return customPayerName.trim();
    }
    return paidBy;
  }, [useCustomPayer, customPayerName, paidBy]);

  const effectiveAdvFrom = useMemo(() => {
    return useCustomAdvFrom ? customAdvFromName.trim() : advFrom;
  }, [useCustomAdvFrom, customAdvFromName, advFrom]);

  const effectiveAdvTo = useMemo(() => {
    return useCustomAdvTo ? customAdvToName.trim() : advTo;
  }, [useCustomAdvTo, customAdvToName, advTo]);

  const livePreview = useMemo(() => {
    const parsedAmt = parseFloat(amountInput);
    return computeSplitPreview(parsedAmt, selectedSplit.length);
  }, [amountInput, selectedSplit.length]);

  const totalSavingsBalance = useMemo(
    () =>
      round2(savingsEntries.reduce((sum, item) => sum + Number(item.amount), 0)),
    [savingsEntries]
  );

  // Also ensure any custom payer selected via "Other Person" can optionally be included in chips if desired,
  // while keeping the exact 8 friends cleanly shown as primary toggle chips.
  const splitChipCandidates = useMemo(() => {
    const base = [...CORE_MEMBERS] as string[];
    const extra = effectivePaidBy.trim();
    if (extra && !base.includes(extra) && useCustomPayer) {
      return [...base, extra];
    }
    return base;
  }, [effectivePaidBy, useCustomPayer]);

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
      const supabase = getSupabaseClient();
      const { data: inserted, error: insertErr } = await supabase
        .from("expenses")
        .insert({
          description: cleanDesc,
          amount: numericAmt,
          paid_by: cleanPayer,
          split_between: selectedSplit,
          is_settlement: false,
        })
        .select("*")
        .single();

      if (insertErr || !inserted) {
        throw new Error(insertErr?.message || "Failed to save expense.");
      }

      const splitInfo = computeSplitPreview(numericAmt, selectedSplit.length);
      if (splitInfo.surplusForSavings > 0) {
        const noteText = `${cleanDesc} (Paid by ${cleanPayer}: ${formatRupees(
          numericAmt
        )} ÷ ${selectedSplit.length} @ ${formatRupees(
          splitInfo.perPersonCharge
        )} each)`;
        const { error: jarErr } = await supabase.from("savings_ledger").insert({
          expense_id: inserted.id,
          entry_type: "rounding_surplus",
          note: noteText,
          amount: splitInfo.surplusForSavings,
        });
        if (!jarErr) {
          await loadAdminSavings(session);
        }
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
      const supabase = getSupabaseClient();
      const desc = cleanNote ? `Advance: ${cleanNote}` : "Advance";
      const { error } = await supabase.from("expenses").insert({
        description: desc,
        amount: numericAmt,
        paid_by: cleanFrom,
        split_between: [cleanTo],
        is_settlement: true,
      });
      if (error) throw new Error(error.message);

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
      const supabase = getSupabaseClient();
      const { error } = await supabase.from("expenses").insert({
        description: "Settlement",
        amount: round2(amount),
        paid_by: from,
        split_between: [to],
        is_settlement: true,
      });
      if (error) throw new Error(error.message);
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
    const ok = window.confirm(promptMsg);
    if (!ok) return;

    setBannerError(null);
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("expenses")
      .delete()
      .eq("id", exp.id);
    if (error) {
      setBannerError(error.message);
      return;
    }
    await Promise.all([loadPublicData(), loadAdminSavings(session)]);
    notify(isAdv ? "Advance removed." : "Expense deleted.");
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
      const supabase = getSupabaseClient();
      for (const p of draftPresets) {
        const { error } = await supabase
          .from("trip_presets")
          .update({
            members: p.members,
            updated_at: new Date().toISOString(),
          })
          .eq("id", p.id);
        if (error) throw new Error(error.message);
      }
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

  async function handleAddManualSavings(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || savingJarBusy) return;
    const amt = round2(parseFloat(manualSavingsAmt));
    const note = manualSavingsNote.trim();
    if (!note || !Number.isFinite(amt) || amt <= 0) return;

    setSavingJarBusy(true);
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("savings_ledger").insert({
      expense_id: null,
      entry_type: "manual_add",
      note,
      amount: amt,
    });
    setSavingJarBusy(false);
    if (error) {
      setBannerError(error.message);
      return;
    }
    setManualSavingsNote("");
    setManualSavingsAmt("");
    await loadAdminSavings(session);
    notify(`Added ${formatRupees(amt)} to Secret Savings Jar.`);
  }

  async function handleDistributeSavings(
    perFriendShare: number,
    totalReturned: number
  ) {
    if (!isAdmin || savingJarBusy || totalReturned <= 0) return;
    const ok = window.confirm(
      `Record distributing ${formatRupees(
        totalReturned
      )} (${formatRupees(
        perFriendShare
      )} each × 8 friends) back from the Savings Jar?`
    );
    if (!ok) return;

    setSavingJarBusy(true);
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("savings_ledger").insert({
      expense_id: null,
      entry_type: "payout",
      note: `End-of-trip split back to 8 friends (${formatRupees(
        perFriendShare
      )} each)`,
      amount: -round2(totalReturned),
    });
    setSavingJarBusy(false);
    if (error) {
      setBannerError(error.message);
      return;
    }
    await loadAdminSavings(session);
    notify("Savings Jar payout recorded!");
  }

  async function handleDeleteSavingsRow(id: string) {
    if (!isAdmin) return;
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("savings_ledger")
      .delete()
      .eq("id", id);
    if (!error) {
      await loadAdminSavings(session);
      notify("Savings entry removed.");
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

  function isUnusedAdvanceTransfer(from: string, to: string): boolean {
    return tripState.advancePairs.some(
      (p) => p.from === to && p.to === from && p.remainingBalance > 0.01
    );
  }

  function renderTransferRow(
    tx: { from: string; to: string; amount: number },
    compact = false
  ) {
    const key = `${tx.from}->${tx.to}`;
    const isAdvRefund =
      settlementMode === "pairwise" && isUnusedAdvanceTransfer(tx.from, tx.to);
    return (
      <div
        key={key}
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border ${
          compact
            ? "border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
            : "border-slate-800 bg-slate-950/80 px-3.5 py-3 text-sm"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab(tx.from)}
            className="font-bold text-rose-400 hover:underline"
          >
            {tx.from}
          </button>
          <span className="text-xs text-slate-400">
            {isAdvRefund ? "holds / returns" : "pays"}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
          <button
            type="button"
            onClick={() => setActiveTab(tx.to)}
            className="font-bold text-emerald-400 hover:underline"
          >
            {tx.to}
          </button>
          <span
            className={`ml-1 rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono font-bold text-white ${
              compact ? "text-xs" : "text-sm"
            }`}
          >
            {formatRupees(tx.amount)}
          </span>
          {isAdvRefund && (
            <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              Unused Advance
            </span>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            disabled={settlingKey === key}
            onClick={() => void handleSettleTransfer(tx.from, tx.to, tx.amount)}
            className={`rounded-xl bg-emerald-500/20 font-bold text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-50 ${
              compact ? "px-2.5 py-1 text-[11px]" : "px-3.5 py-1.5 text-xs"
            }`}
          >
            {settlingKey === key
              ? "Settling..."
              : isAdvRefund
              ? "Refund / Settle"
              : "Settle"}
          </button>
        )}
      </div>
    );
  }

  const perPersonRefundFromJar =
    totalSavingsBalance >= 8 ? Math.floor(totalSavingsBalance / 8) : 0;
  const distributedJarTotal = perPersonRefundFromJar * 8;
  const leftoverJarRupees = round2(totalSavingsBalance - distributedJarTotal);

  function renderAdvancePartyPicker(opts: {
    label: string;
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
          <label className="text-xs font-medium text-slate-400">
            {opts.label}
          </label>
          <button
            type="button"
            onClick={opts.onToggleCustom}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300"
          >
            <UserPlus className="h-3 w-3" />
            {opts.useCustom ? "Choose from 8 friends" : "Other / Custom person"}
          </button>
        </div>

        {opts.useCustom ? (
          <input
            type="text"
            required
            value={opts.customValue}
            onChange={(e) => opts.onChangeCustom(e.target.value)}
            placeholder={opts.placeholder}
            className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {CORE_MEMBERS.map((member) => {
              const active = opts.selected === member;
              const isOther = opts.otherSelected === member;
              return (
                <button
                  key={member}
                  type="button"
                  onClick={() => opts.onSelectMember(member)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? opts.activeClass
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

  function renderAdvancePairCard(pair: (typeof tripState.advancePairs)[number]) {
    const remaining = pair.remainingBalance;
    return (
      <div
        key={`${pair.from}->${pair.to}`}
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-500/25 bg-slate-950/80 px-3.5 py-3"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <button
              type="button"
              onClick={() => setActiveTab(pair.from)}
              className="font-bold text-amber-300 hover:underline"
            >
              {pair.from}
            </button>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
            <button
              type="button"
              onClick={() => setActiveTab(pair.to)}
              className="font-bold text-emerald-300 hover:underline"
            >
              {pair.to}
            </button>
            <span className="ml-1 rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
              Advance: {formatRupees(pair.advanceGiven)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400">
            <span>
              Cut by {pair.to}&apos;s bills:{" "}
              <strong className="font-mono text-slate-200">
                {formatRupees(pair.billsCutByReceiver)}
              </strong>
            </span>
            {pair.billsOwedByReceiver > 0.01 && (
              <span>
                &bull; {pair.to} owed {pair.from} bills:{" "}
                <strong className="font-mono text-slate-200">
                  +{formatRupees(pair.billsOwedByReceiver)}
                </strong>
              </span>
            )}
            {Math.abs(pair.netSettled) > 0.01 && (
              <span>
                &bull; Settled/Refunded:{" "}
                <strong className="font-mono text-slate-200">
                  {formatRupees(Math.abs(pair.netSettled))}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {remaining > 0.01 ? (
            <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-300">
              {formatRupees(remaining)} adv left with {pair.to}
            </span>
          ) : remaining < -0.01 ? (
            <span className="inline-flex items-center rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-xs font-bold text-rose-300">
              Adv used • {pair.from} owes {formatRupees(Math.abs(remaining))}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-bold text-emerald-300">
              ₹0 • Fully adjusted
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 pb-20 text-slate-100">
      {/* Sticky Mobile-First Top Bar + Member Tabs (together so scrolling never slices tabs) */}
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
              return (
                <button
                  key={person}
                  type="button"
                  onClick={() => setActiveTab(person)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? "border-sky-400 bg-sky-500/20 text-white"
                      : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                  }`}
                >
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

        {/* Section 3: Add Expense / Advance Card (Admin Only) */}
        {isAdmin ? (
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
                  onClick={() => {
                    setEntryMode("expense");
                    setBannerError(null);
                  }}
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
                  onClick={() => {
                    setEntryMode("advance");
                    setBannerError(null);
                  }}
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
              <form onSubmit={(e) => void handleAddExpense(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    What for?
                  </label>
                  <input
                    type="text"
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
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
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="500"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Paid By Selector (8 Friends + Custom/Random Payer) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-400">
                    Paid By
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setUseCustomPayer((v) => !v);
                      if (useCustomPayer) {
                        setCustomPayerName("");
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                  >
                    <UserPlus className="h-3 w-3" />
                    {useCustomPayer ? "Choose from 8 friends" : "Other / Random person"}
                  </button>
                </div>

                {useCustomPayer ? (
                  <input
                    type="text"
                    required
                    value={customPayerName}
                    onChange={(e) => setCustomPayerName(e.target.value)}
                    placeholder="Type who paid (e.g., Karan / Friend)..."
                    className="w-full rounded-xl border border-sky-500/40 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {CORE_MEMBERS.map((member) => {
                      const active = paidBy === member;
                      return (
                        <button
                          key={member}
                          type="button"
                          onClick={() => setPaidBy(member)}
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

              {/* Split Among Presets + 8 Chips */}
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
                        onClick={() => applyPreset(preset.id)}
                        className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300"
                      >
                        {preset.label.split(" (")[0]}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSelectedSplit([])}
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
                        onClick={() => toggleMemberInSplit(member)}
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

              {/* Live Calculation Preview + Save */}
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
                      Enter amount & select who ate to preview split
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
            <form onSubmit={(e) => void handleAddAdvance(e)} className="space-y-4">
              <p className="text-xs text-slate-400">
                Friend paying money beforehand? Future expenses paid by the
                receiver will automatically cut from this advance first — later
                they only pay the extra (if needed).
              </p>

              {renderAdvancePartyPicker({
                label: "Which Friend Paid (From)",
                selected: advFrom,
                otherSelected: useCustomAdvTo ? "" : advTo,
                onSelectMember: (member) => {
                  setAdvFrom(member);
                  if (!useCustomAdvTo && advTo === member) {
                    setAdvTo(member === "Rijul" ? "Debajit" : "Rijul");
                  }
                },
                useCustom: useCustomAdvFrom,
                onToggleCustom: () => {
                  setUseCustomAdvFrom((v) => !v);
                  if (useCustomAdvFrom) setCustomAdvFromName("");
                },
                customValue: customAdvFromName,
                onChangeCustom: setCustomAdvFromName,
                placeholder: "Type friend's name who paid...",
                activeClass:
                  "border-amber-500 bg-amber-500/20 text-amber-200",
              })}

              {renderAdvancePartyPicker({
                label: "Paid To Whom (Receiver / Holder)",
                selected: advTo,
                otherSelected: useCustomAdvFrom ? "" : advFrom,
                onSelectMember: (member) => {
                  setAdvTo(member);
                  if (!useCustomAdvFrom && advFrom === member) {
                    setAdvFrom(member === "Debajit" ? "Rijul" : "Debajit");
                  }
                },
                useCustom: useCustomAdvTo,
                onToggleCustom: () => {
                  setUseCustomAdvTo((v) => !v);
                  if (useCustomAdvTo) setCustomAdvToName("");
                },
                customValue: customAdvToName,
                onChangeCustom: setCustomAdvToName,
                placeholder: "Type receiver's name...",
                activeClass:
                  "border-emerald-500 bg-emerald-500/20 text-emerald-300",
              })}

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
                    onChange={(e) => setAdvAmountInput(e.target.value)}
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
                    onChange={(e) => setAdvNote(e.target.value)}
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
                      <strong className="text-amber-300">
                        {effectiveAdvFrom}
                      </strong>{" "}
                      gives{" "}
                      <strong className="text-emerald-300">
                        {effectiveAdvTo}
                      </strong>{" "}
                      <strong className="font-mono text-white">
                        {formatRupees(round2(parseFloat(advAmountInput)))}
                      </strong>{" "}
                      beforehand — bills paid by{" "}
                      <strong className="text-slate-100">
                        {effectiveAdvTo}
                      </strong>{" "}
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
          /* ALL / FINAL BILL TAB */
          <div className="space-y-5">
            {/* Final Settlement Plan */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wide text-slate-200">
                    Final Settlement Plan (Who Pays Whom)
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {settlementMode === "pairwise"
                      ? "Direct bill-by-bill pairs (mutual bills auto-cancel to ₹0)."
                      : "Merged into minimum total UPI transfers so everyone reaches ₹0 net."}
                  </p>
                </div>

                <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSettlementMode("pairwise")}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      settlementMode === "pairwise"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Direct By Bill ({tripState.pairwiseTransfers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettlementMode("simplified")}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      settlementMode === "simplified"
                        ? "bg-sky-500/20 text-sky-300"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Minimum UPI ({tripState.settlements.length})
                  </button>
                </div>
              </div>

              {tripState.isAllSettled ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  <span>All settled up! Everyone&apos;s bill is ₹0.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {settlementMode === "simplified" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-100">
                      <span>
                        <strong>Why fewer / smaller numbers here?</strong>{" "}
                        Minimum UPI offsets what friends owe you directly
                        against what you owe others (saving extra transfers).
                      </span>
                      <button
                        type="button"
                        onClick={() => setSettlementMode("pairwise")}
                        className="shrink-0 font-bold text-emerald-300 underline hover:text-emerald-200"
                      >
                        Show Direct By Bill (
                        {tripState.pairwiseTransfers.length}) &rarr;
                      </button>
                    </div>
                  )}

                  {settlementMode === "pairwise" ? (
                    <div className="space-y-3">
                      {groupedPairwiseByCreditor.map(([creditor, list]) => {
                        const groupTotal = round2(
                          list.reduce((acc, tx) => acc + tx.amount, 0)
                        );
                        const advRefundCount = list.filter((tx) =>
                          isUnusedAdvanceTransfer(tx.from, tx.to)
                        ).length;
                        const allAdvRefunds =
                          advRefundCount > 0 && advRefundCount === list.length;
                        const someAdvRefunds =
                          advRefundCount > 0 && advRefundCount < list.length;
                        return (
                          <div
                            key={creditor}
                            className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3"
                          >
                            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-slate-200">
                                {allAdvRefunds ? "Unused advance held for " : someAdvRefunds ? "Bills & advance for " : "Collect for "}
                                <button
                                  type="button"
                                  onClick={() => setActiveTab(creditor)}
                                  className="text-emerald-400 hover:underline"
                                >
                                  {creditor}
                                </button>
                                {!allAdvRefunds && !someAdvRefunds ? "'s bills" : ""}
                              </span>
                              <span className="font-mono font-bold text-emerald-300">
                                Total {formatRupees(groupTotal)}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {list.map((tx) => renderTransferRow(tx, true))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {displayedTransfers.map((tx) => renderTransferRow(tx))}
                    </div>
                  )}

                  {tripState.autoOffsetPairs.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                        Auto-Canceled Mutual Bills (₹0 Transfers Needed)
                      </div>
                      {tripState.autoOffsetPairs.map((pair) => {
                        const remaining = tripState.pairwiseTransfers.find(
                          (t) =>
                            (t.from === pair.personA &&
                              t.to === pair.personB) ||
                            (t.from === pair.personB && t.to === pair.personA)
                        );
                        return (
                          <div
                            key={`${pair.personA}-${pair.personB}`}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300"
                          >
                            <span>
                              <strong className="text-white">
                                {pair.personA}
                              </strong>{" "}
                              &harr;{" "}
                              <strong className="text-white">
                                {pair.personB}
                              </strong>
                              : {formatRupees(pair.canceledAmount)} canceled
                              automatically
                            </span>
                            {!remaining ? (
                              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                                ₹0 owed each other
                              </span>
                            ) : (
                              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300">
                                Net: {remaining.from} pays {remaining.to}{" "}
                                {formatRupees(remaining.amount)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Pre-Trip Advances Tracker (shown only when advances exist) */}
            {tripState.hasAnyAdvances && (
              <section className="rounded-2xl border border-amber-500/30 bg-slate-900 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-300">
                      <HandCoins className="h-4 w-4 text-amber-400" />
                      Pre-Trip Advances &amp; Remaining Credit
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Expenses paid by the receiver deduct from these advances first. Switch to Minimum UPI above if someone else pays and you want cross-debts merged.
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    {tripState.advancePairs.length}{" "}
                    {tripState.advancePairs.length === 1 ? "friend" : "friends"}
                  </span>
                </div>
                <div className="space-y-2">
                  {tripState.advancePairs.map((pair) =>
                    renderAdvancePairCard(pair)
                  )}
                </div>
              </section>
            )}

            {/* All Members Net Snapshot */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-200">
                Everyone&apos;s Live Balance (Tap a Name for Proof History)
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {tripState.allPeople.map((name) => {
                  const s = tripState.summariesByPerson[name];
                  const net = s ? s.netBalance : 0;
                  const netAdvHeld = s
                    ? round2(s.advancesReceived - s.advancesGiven)
                    : 0;
                  const isPureAdvanceHolder =
                    net < -0.01 && netAdvHeld >= Math.abs(net) - 0.01;
                  const billIn = round2(
                    tripState.pairwiseTransfers
                      .filter((t) => t.to === name)
                      .reduce((acc, t) => acc + t.amount, 0)
                  );
                  const billOut = round2(
                    tripState.pairwiseTransfers
                      .filter((t) => t.from === name)
                      .reduce((acc, t) => acc + t.amount, 0)
                  );
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setActiveTab(name)}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-left transition hover:border-slate-700"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white">
                          {name}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Paid {formatRupees(s.totalPaidOutOfPocket)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        Share: {formatRupees(s.totalChargedShare)}
                      </div>
                      {(s.advancesGiven > 0.01 ||
                        s.advancesReceived > 0.01) && (
                        <div className="mt-0.5 text-[10px] font-medium text-amber-300/90">
                          {s.advancesGiven > 0.01
                            ? `Adv: +${formatRupees(s.advancesGiven)}`
                            : `Adv Held: ${formatRupees(s.advancesReceived)}`}
                        </div>
                      )}
                      <div
                        className={`mt-1.5 font-mono text-base font-bold ${
                          net > 0.01
                            ? "text-emerald-400"
                            : isPureAdvanceHolder
                            ? "text-amber-300"
                            : net < -0.01
                            ? "text-rose-400"
                            : "text-slate-400"
                        }`}
                      >
                        {net > 0.01
                          ? `Gets ${formatRupees(net)}`
                          : isPureAdvanceHolder
                          ? `Holds Adv ${formatRupees(Math.abs(net))}`
                          : net < -0.01
                          ? `Owes ${formatRupees(Math.abs(net))}`
                          : "₹0 Settled"}
                      </div>
                      {billIn > 0.01 && billOut > 0.01 && (
                        <div className="mt-1 font-mono text-[10px] text-slate-400">
                          <span className="text-emerald-400">
                            +{formatRupees(billIn)}
                          </span>{" "}
                          &minus;{" "}
                          <span className="text-rose-400">
                            {formatRupees(billOut)}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Full Trip Audit Log */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-sky-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wide text-slate-200">
                    Trip Expense &amp; Settlement Audit Log
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  {tripState.newestFirstExpenses.length} entries
                </span>
              </div>

              {tripState.newestFirstExpenses.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
                  No expenses logged yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {tripState.newestFirstExpenses.map((exp, idx) => {
                    const roundNo = tripState.newestFirstExpenses.length - idx;
                    const splitCalc = computeSplitPreview(
                      exp.amount,
                      exp.split_between.length
                    );
                    const isAdv = isAdvanceRow(exp);
                    const advNoteText = isAdv
                      ? getAdvanceNote(exp.description)
                      : null;
                    return (
                      <div
                        key={exp.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                              #{roundNo}
                            </span>
                            <span className="text-sm font-semibold text-white">
                              {isAdv
                                ? `Advance: ${exp.paid_by} → ${exp.split_between[0]}${
                                    advNoteText ? ` (${advNoteText})` : ""
                                  }`
                                : exp.is_settlement
                                ? `Settlement: ${exp.paid_by} → ${exp.split_between[0]}`
                                : exp.description}
                            </span>
                            {isAdv ? (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                ADVANCE
                              </span>
                            ) : (
                              exp.is_settlement && (
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                  SETTLED
                                </span>
                              )
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            {isAdv ? (
                              <>
                                Pre-trip advance held by {exp.split_between[0]}{" "}
                                &bull; {shortTime(exp.created_at)}
                              </>
                            ) : exp.is_settlement ? (
                              <>
                                Direct settlement &bull; {shortTime(exp.created_at)}
                              </>
                            ) : (
                              <>
                                Paid by{" "}
                                <strong className="text-slate-200">
                                  {exp.paid_by}
                                </strong>{" "}
                                &bull;{" "}
                                <strong className="text-sky-300">
                                  {formatRupees(splitCalc.perPersonCharge)} each
                                </strong>{" "}
                                ({exp.split_between.join(", ")}) &bull;{" "}
                                {shortTime(exp.created_at)}
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-sm font-bold text-white">
                            {formatRupees(exp.amount)}
                          </span>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteExpense(exp)}
                              aria-label="Delete expense"
                              className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : (
          /* INDIVIDUAL PERSON TAB VIEW */
          activePersonSummary && (
            <div className="space-y-5">
              {/* 3 Summary Cards */}
              <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs font-medium text-slate-400">
                    Total Paid Out of Pocket
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {formatRupees(activePersonSummary.totalPaidOutOfPocket)}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs font-medium text-slate-400">
                    Total Trip Share
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-slate-200">
                    {formatRupees(activePersonSummary.totalChargedShare)}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs font-medium text-slate-400">
                    Net Status ({activePersonSummary.name})
                  </div>
                  {(() => {
                    const net = activePersonSummary.netBalance;
                    const netAdvHeld = round2(
                      activePersonSummary.advancesReceived -
                        activePersonSummary.advancesGiven
                    );
                    const pureAdvHold =
                      net < -0.01 && netAdvHeld >= Math.abs(net) - 0.01;
                    return (
                      <>
                        <div
                          className={`mt-1 font-mono text-2xl font-bold ${
                            net > 0.01
                              ? "text-emerald-400"
                              : pureAdvHold
                              ? "text-amber-300"
                              : net < -0.01
                              ? "text-rose-400"
                              : "text-slate-300"
                          }`}
                        >
                          {net > 0.01
                            ? `Gets back ${formatRupees(net)}`
                            : pureAdvHold
                            ? `Holds ${formatRupees(Math.abs(net))} Advance`
                            : net < -0.01
                            ? `Needs to pay ${formatRupees(Math.abs(net))}`
                            : "All settled (₹0)"}
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-slate-400">
                          {formatRupees(activePersonSummary.totalPaidOutOfPocket)}{" "}
                          bills &minus;{" "}
                          {formatRupees(activePersonSummary.totalChargedShare)}{" "}
                          share
                          {activePersonSummary.advancesGiven > 0.01 &&
                            ` + ${formatRupees(activePersonSummary.advancesGiven)} adv`}
                          {activePersonSummary.advancesReceived > 0.01 &&
                            ` − ${formatRupees(activePersonSummary.advancesReceived)} adv held`}
                          {activePersonSummary.settlementsPaid > 0.01 &&
                            ` + ${formatRupees(activePersonSummary.settlementsPaid)} settled`}
                          {activePersonSummary.settlementsReceived > 0.01 &&
                            ` − ${formatRupees(activePersonSummary.settlementsReceived)} settled recv`}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </section>

              {/* Pre-Trip Advances for this Person (only shown if involved in an advance) */}
              {(() => {
                const relevantAdvances = tripState.advancePairs.filter(
                  (p) =>
                    p.from === activePersonSummary.name ||
                    p.to === activePersonSummary.name
                );
                if (relevantAdvances.length === 0) return null;
                return (
                  <section className="rounded-2xl border border-amber-500/30 bg-slate-900 p-4 sm:p-5">
                    <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-300">
                      <HandCoins className="h-4 w-4 text-amber-400" />
                      Advance Balance ({activePersonSummary.name})
                    </h2>
                    <div className="space-y-2">
                      {relevantAdvances.map((pair) =>
                        renderAdvancePairCard(pair)
                      )}
                    </div>
                  </section>
                );
              })()}

              {/* Direct Action List for this Person */}
              <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold uppercase tracking-wide text-slate-200">
                    Direct Transfers for {activePersonSummary.name}
                  </h2>
                  <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setSettlementMode("pairwise")}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        settlementMode === "pairwise"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Direct By Bill
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettlementMode("simplified")}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        settlementMode === "simplified"
                          ? "bg-sky-500/20 text-sky-300"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Minimum UPI
                    </button>
                  </div>
                </div>

                {(() => {
                  const personName = activePersonSummary.name;
                  const relevant = displayedTransfers.filter(
                    (tx) => tx.from === personName || tx.to === personName
                  );
                  const pairwiseIncoming = tripState.pairwiseTransfers.filter(
                    (tx) => tx.to === personName
                  );
                  const pairwiseOutgoing = tripState.pairwiseTransfers.filter(
                    (tx) => tx.from === personName
                  );
                  const inTotal = round2(
                    pairwiseIncoming.reduce((acc, tx) => acc + tx.amount, 0)
                  );
                  const outTotal = round2(
                    pairwiseOutgoing.reduce((acc, tx) => acc + tx.amount, 0)
                  );
                  const relevantOffsets = tripState.autoOffsetPairs.filter(
                    (p) => p.personA === personName || p.personB === personName
                  );
                  const otherTransfers = displayedTransfers.filter(
                    (tx) => tx.from !== personName && tx.to !== personName
                  );

                  return (
                    <div className="space-y-4">
                      {inTotal > 0.01 && outTotal > 0.01 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-xs">
                          <div className="text-slate-300">
                            Bill-by-bill:{" "}
                            <strong className="font-mono text-emerald-400">
                              Receives {formatRupees(inTotal)}
                            </strong>{" "}
                            &minus;{" "}
                            <strong className="font-mono text-rose-400">
                              Pays {formatRupees(outTotal)}
                            </strong>{" "}
                            ={" "}
                            <strong className="font-mono text-white">
                              Net{" "}
                              {activePersonSummary.netBalance >= 0
                                ? `Gets ${formatRupees(
                                    activePersonSummary.netBalance
                                  )}`
                                : `Owes ${formatRupees(
                                    Math.abs(activePersonSummary.netBalance)
                                  )}`}
                            </strong>
                          </div>
                          {settlementMode === "simplified" && (
                            <button
                              type="button"
                              onClick={() => setSettlementMode("pairwise")}
                              className="font-semibold text-emerald-300 underline hover:text-emerald-200"
                            >
                              View Separate Bills &rarr;
                            </button>
                          )}
                        </div>
                      )}

                      {relevant.length === 0 ? (
                        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          <span>
                            {personName} has ₹0 pending transfers right now
                            {settlementMode === "simplified" &&
                            !tripState.isAllSettled
                              ? " in Minimum UPI mode."
                              : "."}
                          </span>
                        </div>
                      ) : settlementMode === "pairwise" &&
                        pairwiseIncoming.length > 0 &&
                        pairwiseOutgoing.length > 0 ? (
                        <div className="space-y-3">
                          <div>
                            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-400">
                              To Collect ({formatRupees(inTotal)})
                            </div>
                            <div className="space-y-1.5">
                              {pairwiseIncoming.map((tx) =>
                                renderTransferRow(tx)
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-rose-400">
                              To Pay ({formatRupees(outTotal)})
                            </div>
                            <div className="space-y-1.5">
                              {pairwiseOutgoing.map((tx) =>
                                renderTransferRow(tx)
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {relevant.map((tx) => renderTransferRow(tx))}
                        </div>
                      )}

                      {relevantOffsets.length > 0 && (
                        <div className="space-y-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5">
                          {relevantOffsets.map((pair) => {
                            const other =
                              pair.personA === personName
                                ? pair.personB
                                : pair.personA;
                            const remaining =
                              tripState.pairwiseTransfers.find(
                                (t) =>
                                  (t.from === pair.personA &&
                                    t.to === pair.personB) ||
                                  (t.from === pair.personB &&
                                    t.to === pair.personA)
                              );
                            return (
                              <div
                                key={`${pair.personA}-${pair.personB}`}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300"
                              >
                                <span>
                                  Mutual bills with{" "}
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab(other)}
                                    className="font-bold text-white hover:underline"
                                  >
                                    {other}
                                  </button>
                                  : {formatRupees(pair.canceledAmount)} canceled
                                  automatically
                                </span>
                                {!remaining ? (
                                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                                    {other} &harr; {personName}: ₹0
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300">
                                    Net: {remaining.from} pays {remaining.to}{" "}
                                    {formatRupees(remaining.amount)}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {otherTransfers.length > 0 && (
                        <div className="border-t border-slate-800/90 pt-3">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                              Everyone Else&apos;s Pending Transfers
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveTab("ALL")}
                              className="text-[11px] font-semibold text-sky-400 hover:underline"
                            >
                              Full Final Bill &rarr;
                            </button>
                          </div>
                          <div className="space-y-1.5">
                            {otherTransfers.map((tx) =>
                              renderTransferRow(tx, true)
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </section>

              {/* Anti-Scam Round-by-Round Audit & Offset History Column */}
              <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-200">
                      <History className="h-4 w-4 text-sky-400" />
                      Round-by-Round Balance History &amp; Auto-Offset Proof
                    </h2>
                    <p className="text-xs text-slate-400">
                      Every round {activePersonSummary.name} paid or shared, showing
                      exact running balance after each bill.
                    </p>
                  </div>
                </div>

                {activePersonSummary.auditHistory.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
                    No expenses recorded for {activePersonSummary.name} yet.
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
                              &bull;{" "}
                              {item.isAdvance ? "Advance" : "Bill"}:{" "}
                              {formatRupees(item.expense.amount)} &bull;{" "}
                              {shortTime(item.expense.created_at)}
                            </div>
                          </div>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteExpense(item.expense)
                              }
                              aria-label="Delete expense"
                              className="rounded-lg border border-slate-800 p-1.5 text-slate-500 hover:border-rose-500/40 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Running Score Proof Bar */}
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
            </div>
          )
        )}
      </main>

      {/* Admin Unlock Modal */}
      {showAuthModal && (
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
                onClick={() => setShowAuthModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-400">
              Only Rijul ({ADMIN_EMAIL}) can add/delete expenses, mark
              settlements, edit presets, or access the private Savings Jar. Your 7
              friends never need to sign in.
            </p>

            <form onSubmit={(e) => void handleAdminSignIn(e)} className="space-y-3">
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Admin Email"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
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
                  onClick={() => void handleAdminSignUp()}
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
      )}

      {/* Private Admin-Only Savings Jar Drawer */}
      {isAdmin && showSavingsDrawer && (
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
                    Hidden from all 7 friends by Supabase database RLS.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSavingsDrawer(false)}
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    End-of-trip ÷ 8 friends:{" "}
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
                      void handleDistributeSavings(
                        perPersonRefundFromJar,
                        distributedJarTotal
                      )
                    }
                    className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-40"
                  >
                    Distribute ÷ 8
                  </button>
                </div>
              </div>
            </div>

            {/* Add manual surplus if needed */}
            <form
              onSubmit={(e) => void handleAddManualSavings(e)}
              className="mb-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={manualSavingsNote}
                onChange={(e) => setManualSavingsNote(e.target.value)}
                placeholder="Extra cash note (optional)..."
                className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              <input
                type="number"
                min="1"
                step="0.01"
                value={manualSavingsAmt}
                onChange={(e) => setManualSavingsAmt(e.target.value)}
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
                        onClick={() => void handleDeleteSavingsRow(entry.id)}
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
      )}

      {/* Edit Presets Modal (Admin Only) */}
      {isAdmin && showPresetsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Edit Quick Group Presets
              </h2>
              <button
                type="button"
                onClick={() => setShowPresetsModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-400">
              Changes sync live across all 8 phones via Supabase.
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
                    {CORE_MEMBERS.map((member) => {
                      const active = preset.members.includes(member);
                      return (
                        <button
                          key={member}
                          type="button"
                          onClick={() =>
                            setDraftPresets((prev) =>
                              prev.map((p) => {
                                if (p.id !== preset.id) return p;
                                const nextMembers = active
                                  ? p.members.filter((m) => m !== member)
                                  : [...p.members, member];
                                return { ...p, members: nextMembers };
                              })
                            )
                          }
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
                onClick={() => setShowPresetsModal(false)}
                className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingPresets}
                onClick={() => void handleSavePresets()}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {savingPresets ? "Saving..." : "Save Presets"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-emerald-500/40 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-emerald-300 shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
