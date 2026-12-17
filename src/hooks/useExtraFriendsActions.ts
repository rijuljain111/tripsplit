"use client";

import type React from "react";
import { useState } from "react";
import {
  persistExtraFriendsRow,
  renameFriendAcrossExpenses,
  updatePresetsBatch,
} from "@/lib/tripDbActions";
import { DEFAULT_PRESETS } from "@/components/TripSplitShared";
import type { ExpenseRow, TripPreset } from "@/types/tripsplit";

/** Manages dynamic extra friends/tabs and quick group presets in Supabase. */
export function useExtraFriendsActions(params: {
  isAdmin: boolean;
  allMembers: string[];
  extraFriends: string[];
  presets: TripPreset[];
  expenses: ExpenseRow[];
  activeTab: string;
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
  setSelectedSplit: React.Dispatch<React.SetStateAction<string[]>>;
  paidBy: string;
  setPaidBy: React.Dispatch<React.SetStateAction<string>>;
  advFrom: string;
  setAdvFrom: React.Dispatch<React.SetStateAction<string>>;
  advTo: string;
  setAdvTo: React.Dispatch<React.SetStateAction<string>>;
  loadPublicData: () => Promise<void>;
  setBannerError: (msg: string | null) => void;
  notify: (msg: string) => void;
}) {
  const {
    isAdmin,
    allMembers,
    extraFriends,
    presets,
    expenses,
    activeTab,
    setActiveTab,
    setSelectedSplit,
    paidBy,
    setPaidBy,
    advFrom,
    setAdvFrom,
    advTo,
    setAdvTo,
    loadPublicData,
    setBannerError,
    notify,
  } = params;

  const [showPresetsModal, setShowPresetsModal] = useState<boolean>(false);
  const [draftPresets, setDraftPresets] =
    useState<TripPreset[]>(DEFAULT_PRESETS);
  const [savingPresets, setSavingPresets] = useState<boolean>(false);

  const [showFriendsModal, setShowFriendsModal] = useState<boolean>(false);
  const [newFriendInput, setNewFriendInput] = useState<string>("");
  const [includeNewInSplit, setIncludeNewInSplit] = useState<boolean>(true);
  const [savingFriends, setSavingFriends] = useState<boolean>(false);
  const [editingFriend, setEditingFriend] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState<string>("");

  function openPresetsModal() {
    setDraftPresets(presets.map((p) => ({ ...p, members: [...p.members] })));
    setShowPresetsModal(true);
  }

  function openFriendsModal() {
    setEditingFriend(null);
    setShowFriendsModal(true);
  }

  function closeAdminModals() {
    setShowPresetsModal(false);
    setShowFriendsModal(false);
  }

  function togglePresetMember(presetId: string, member: string) {
    setDraftPresets((prev) =>
      prev.map((p) => {
        if (p.id !== presetId) return p;
        const active = p.members.includes(member);
        const nextMembers = active
          ? p.members.filter((m) => m !== member)
          : [...p.members, member];
        return { ...p, members: nextMembers };
      })
    );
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

  return {
    showPresetsModal,
    setShowPresetsModal,
    draftPresets,
    savingPresets,
    openPresetsModal,
    togglePresetMember,
    handleSavePresets,
    showFriendsModal,
    setShowFriendsModal,
    newFriendInput,
    setNewFriendInput,
    includeNewInSplit,
    setIncludeNewInSplit,
    savingFriends,
    editingFriend,
    setEditingFriend,
    renameValue,
    setRenameValue,
    openFriendsModal,
    closeAdminModals,
    handleAddExtraFriends,
    handleRemoveExtraFriend,
    handleRenameExtraFriend,
  };
}
