import { computeSplitPreview, formatRupees, round2 } from "@/lib/settlement";
import { getSupabaseClient } from "@/lib/supabaseClient";
import {
  EXTRA_FRIENDS_ROW_ID,
  type ExpenseRow,
  type TripPreset,
} from "@/types/tripsplit";

export async function insertExpenseWithJar(params: {
  description: string;
  amount: number;
  paidBy: string;
  splitBetween: string[];
}) {
  const supabase = getSupabaseClient();
  const { data: inserted, error: insertErr } = await supabase
    .from("expenses")
    .insert({
      description: params.description,
      amount: params.amount,
      paid_by: params.paidBy,
      split_between: params.splitBetween,
      is_settlement: false,
    })
    .select("*")
    .single();

  if (insertErr || !inserted) {
    throw new Error(insertErr?.message || "Failed to save expense.");
  }

  const splitInfo = computeSplitPreview(
    params.amount,
    params.splitBetween.length
  );
  let recordedJar = false;

  if (splitInfo.surplusForSavings > 0) {
    const noteText = `${params.description} (Paid by ${params.paidBy}: ${formatRupees(
      params.amount
    )} ÷ ${params.splitBetween.length} @ ${formatRupees(
      splitInfo.perPersonCharge
    )} each)`;
    const { error: jarErr } = await supabase.from("savings_ledger").insert({
      expense_id: inserted.id,
      entry_type: "rounding_surplus",
      note: noteText,
      amount: splitInfo.surplusForSavings,
    });
    if (!jarErr) recordedJar = true;
  }

  return { splitInfo, recordedJar };
}

export async function insertSettlementOrAdvance(params: {
  description: string;
  amount: number;
  paidBy: string;
  recipient: string;
}) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("expenses").insert({
    description: params.description,
    amount: round2(params.amount),
    paid_by: params.paidBy,
    split_between: [params.recipient],
    is_settlement: true,
  });
  if (error) throw new Error(error.message);
}

export async function deleteExpenseRow(expenseId: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId);
  if (error) throw new Error(error.message);
}

export async function updatePresetsBatch(presetsToSave: TripPreset[]) {
  const supabase = getSupabaseClient();
  for (const preset of presetsToSave) {
    const { error } = await supabase
      .from("trip_presets")
      .update({
        members: preset.members,
        updated_at: new Date().toISOString(),
      })
      .eq("id", preset.id);
    if (error) throw new Error(error.message);
  }
}

export async function persistExtraFriendsRow(
  nextExtras: string[],
  updatedPresets?: TripPreset[]
) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("trip_presets").upsert(
    {
      id: EXTRA_FRIENDS_ROW_ID,
      label: "Extra Trip Friends",
      members: nextExtras,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );
  if (error) throw new Error(error.message);

  if (updatedPresets && updatedPresets.length > 0) {
    await updatePresetsBatch(updatedPresets);
  }
}

export async function renameFriendAcrossExpenses(
  expenses: ExpenseRow[],
  oldName: string,
  newName: string
) {
  const supabase = getSupabaseClient();
  const touched = expenses.filter(
    (exp) =>
      exp.paid_by === oldName || (exp.split_between || []).includes(oldName)
  );
  for (const exp of touched) {
    const nextPaidBy = exp.paid_by === oldName ? newName : exp.paid_by;
    const nextSplit = (exp.split_between || []).map((m) =>
      m === oldName ? newName : m
    );
    const { error } = await supabase
      .from("expenses")
      .update({ paid_by: nextPaidBy, split_between: nextSplit })
      .eq("id", exp.id);
    if (error) throw new Error(error.message);
  }
}

export async function insertSavingsEntry(params: {
  entryType: "manual_add" | "payout";
  note: string;
  amount: number;
}) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("savings_ledger").insert({
    expense_id: null,
    entry_type: params.entryType,
    note: params.note,
    amount: params.amount,
  });
  if (error) throw new Error(error.message);
}

export async function deleteSavingsEntry(id: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("savings_ledger").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
