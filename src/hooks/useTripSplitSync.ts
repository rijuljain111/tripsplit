"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { computeTripState } from "@/lib/settlement";
import {
  ADMIN_EMAIL,
  getSupabaseClient,
  isAdminSession,
  isSupabaseConfigured,
} from "@/lib/supabaseClient";
import {
  signInTripAdmin,
  signOutTripAdmin,
  signUpTripAdmin,
} from "@/lib/tripAuthActions";
import { DEFAULT_PRESETS } from "@/components/TripSplitShared";
import {
  CORE_MEMBERS,
  EXTRA_FRIENDS_ROW_ID,
  type ExpenseRow,
  type SavingsEntry,
  type TripPreset,
} from "@/types/tripsplit";
import type { Session } from "@supabase/supabase-js";

/** Manages Supabase realtime data sync, admin auth session, and derived trip computation. */
export function useTripSplitSync(onSignOutCleanup?: () => void) {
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

  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [settlementMode, setSettlementMode] = useState<
    "pairwise" | "simplified"
  >("pairwise");

  // Admin Unlock Modal
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authEmail, setAuthEmail] = useState<string>(ADMIN_EMAIL);
  const [authPassword, setAuthPassword] = useState<string>("");
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const cleanupRef = useRef(onSignOutCleanup);
  cleanupRef.current = onSignOutCleanup;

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
        cleanupRef.current?.();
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
  }, [tripState]);

  async function handleAdminSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setAuthBusy(true);
    setAuthMessage(null);
    const res = await signInTripAdmin({
      email: authEmail,
      password: authPassword,
    });
    setAuthBusy(false);
    if (!res.ok) {
      setAuthMessage(res.message);
      return;
    }
    setAuthPassword("");
    setShowAuthModal(false);
    notify("Admin unlocked! You can now add, settle & open Savings Jar.");
  }

  async function handleAdminSignUp() {
    if (!configured) return;
    setAuthBusy(true);
    setAuthMessage(null);
    const res = await signUpTripAdmin({
      email: authEmail,
      password: authPassword,
    });
    setAuthBusy(false);
    if (!res.ok) {
      setAuthMessage(res.message);
      return;
    }
    if (res.unlockedNow) {
      setAuthPassword("");
      setShowAuthModal(false);
      notify(res.message);
      return;
    }
    setAuthMessage(res.message);
  }

  async function handleAdminSignOut() {
    if (!configured) return;
    await signOutTripAdmin();
    notify("Locked back to View Only mode.");
  }

  return {
    expenses,
    presets,
    extraFriends,
    savingsEntries,
    session,
    isAdmin,
    loading,
    realtimeLive,
    bannerError,
    setBannerError,
    toast,
    notify,
    activeTab,
    setActiveTab,
    settlementMode,
    setSettlementMode,
    allMembers,
    isCoreMember,
    tripState,
    activePersonSummary,
    displayedTransfers,
    groupedPairwiseByCreditor,
    loadPublicData,
    loadAdminSavings,
    showAuthModal,
    setShowAuthModal,
    authEmail,
    setAuthEmail,
    authPassword,
    setAuthPassword,
    authBusy,
    authMessage,
    setAuthMessage,
    handleAdminSignIn,
    handleAdminSignUp,
    handleAdminSignOut,
  };
}
