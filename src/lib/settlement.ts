import {
  CORE_MEMBERS,
  type AdvancePairSummary,
  type AutoOffsetPair,
  type ExpenseRow,
  type PersonAuditEntry,
  type PersonSummary,
  type SettlementTransfer,
  type TripComputation,
} from "@/types/tripsplit";

/**
 * Identifies pre-trip advance / deposit transfers stored using `is_settlement: true`
 * and `"Advance"` / `"Advance: ..."` description, preserving existing DB schema & RLS.
 */
export function isAdvanceRow(
  exp: Pick<ExpenseRow, "is_settlement" | "description">
): boolean {
  if (!exp.is_settlement) return false;
  const desc = (exp.description || "").trim();
  return desc === "Advance" || desc.startsWith("Advance:");
}

export function getAdvanceNote(description: string): string | null {
  const desc = (description || "").trim();
  if (desc.startsWith("Advance:")) {
    const rest = desc.slice("Advance:".length).trim();
    return rest || null;
  }
  return null;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatRupees(value: number): string {
  const rounded = round2(value);
  const abs = Math.abs(rounded);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.005;
  const formatted = isWhole
    ? Math.round(abs).toLocaleString("en-IN")
    : abs.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  return rounded < -0.005 ? `-₹${formatted}` : `₹${formatted}`;
}

/**
 * Option A (Ceiling Whole-Rupee Split):
 * Each participant pays Math.ceil(amount / splitCount), guaranteeing bills are covered
 * cleanly in whole rupees and sending any positive remainder to the Admin's Savings Jar.
 */
export function computeSplitPreview(
  amount: number,
  splitCount: number
): {
  realAmount: number;
  perPersonCharge: number;
  chargedTotal: number;
  surplusForSavings: number;
} {
  const realAmount = Math.max(0, round2(Number(amount) || 0));
  if (realAmount <= 0 || splitCount <= 0) {
    return {
      realAmount: 0,
      perPersonCharge: 0,
      chargedTotal: 0,
      surplusForSavings: 0,
    };
  }
  const perPersonCharge = Math.ceil(realAmount / splitCount);
  const chargedTotal = round2(perPersonCharge * splitCount);
  const surplusForSavings = round2(Math.max(0, chargedTotal - realAmount));
  return { realAmount, perPersonCharge, chargedTotal, surplusForSavings };
}

function buildOffsetNote(
  before: number,
  effect: number,
  after: number,
  isSettlement: boolean,
  isAdvance = false,
  counterparty = ""
): string | null {
  if (isAdvance) {
    if (effect > 0.01) {
      if (before < -0.01 && Math.abs(after) <= 0.01) {
        return `Advance cleared ${formatRupees(Math.abs(before))} owed → ₹0`;
      }
      if (before < -0.01 && after > 0.01) {
        return `Cleared ${formatRupees(Math.abs(before))} owed + ${formatRupees(after)} advance left`;
      }
      if (before < -0.01 && after < -0.01) {
        return `Reduced owed debt by ${formatRupees(effect)}`;
      }
      return `Advance paid${counterparty ? ` to ${counterparty}` : ""}: ${formatRupees(effect)}`;
    }
    if (effect < -0.01) {
      return `Advance held${counterparty ? ` from ${counterparty}` : ""}: ${formatRupees(Math.abs(effect))}`;
    }
    return null;
  }
  if (isSettlement) {
    return Math.abs(after) <= 0.01 ? "Settled balance to ₹0" : null;
  }
  if (before < -0.01 && effect > 0.01) {
    if (Math.abs(after) <= 0.01) {
      return `Auto-offset cleared ${formatRupees(Math.abs(before))} owed → ₹0`;
    }
    if (after > 0.01) {
      return `Cleared ${formatRupees(Math.abs(before))} owed + +${formatRupees(after)} net credit`;
    }
    return `Reduced owed debt by ${formatRupees(effect)}`;
  }
  if (before > 0.01 && effect < -0.01) {
    if (Math.abs(after) <= 0.01) {
      return `Auto-offset used +${formatRupees(before)} credit → ₹0`;
    }
    if (after > 0.01) {
      return `Cut ${formatRupees(Math.abs(effect))} from credit → ${formatRupees(after)} left`;
    }
    if (after < -0.01) {
      return `Used +${formatRupees(before)} credit; now owe ${formatRupees(Math.abs(after))}`;
    }
  }
  return null;
}

export function computeTripState(
  expenses: ExpenseRow[],
  extraMembers: string[] = []
): TripComputation {
  const chronologicalExpenses = [...expenses].sort((a, b) => {
    const tA = Date.parse(a.created_at) || 0;
    const tB = Date.parse(b.created_at) || 0;
    if (tA !== tB) return tA - tB;
    return a.id.localeCompare(b.id);
  });

  const newestFirstExpenses = [...chronologicalExpenses].reverse();

  // Preserve the 8 core friends first, then dynamic extra friends, then any legacy custom names from bills
  const peopleSet = new Set<string>(CORE_MEMBERS);
  for (const extra of extraMembers) {
    const clean = extra?.trim();
    if (clean) peopleSet.add(clean);
  }
  for (const exp of chronologicalExpenses) {
    if (exp.paid_by?.trim()) peopleSet.add(exp.paid_by.trim());
    for (const m of exp.split_between || []) {
      if (m?.trim()) peopleSet.add(m.trim());
    }
  }
  const allPeople = Array.from(peopleSet);

  const summariesByPerson: Record<string, PersonSummary> = {};
  for (const name of allPeople) {
    summariesByPerson[name] = {
      name,
      totalPaidOutOfPocket: 0,
      totalChargedShare: 0,
      advancesGiven: 0,
      advancesReceived: 0,
      settlementsPaid: 0,
      settlementsReceived: 0,
      netBalance: 0,
      auditHistory: [],
    };
  }

  let totalTripSpend = 0;
  let totalRoundingSurplus = 0;
  let hasLumpSumOvershoot = false;

  // Track exact pairwise raw debts (pairLedger[A][B] > 0 means A owes B before cross-person simplification)
  const pairLedger: Record<string, Record<string, number>> = {};
  const pairDirectedVolume: Record<string, Record<string, number>> = {};
  const pairAdvanceVolume: Record<string, Record<string, number>> = {};
  const pairSettleVolume: Record<string, Record<string, number>> = {};
  for (const a of allPeople) {
    pairLedger[a] = {};
    pairDirectedVolume[a] = {};
    pairAdvanceVolume[a] = {};
    pairSettleVolume[a] = {};
    for (const b of allPeople) {
      pairLedger[a][b] = 0;
      pairDirectedVolume[a][b] = 0;
      pairAdvanceVolume[a][b] = 0;
      pairSettleVolume[a][b] = 0;
    }
  }

  chronologicalExpenses.forEach((exp, idx) => {
    const roundNumber = idx + 1;
    const paidBy = (exp.paid_by || "").trim();
    const participants = Array.from(
      new Set((exp.split_between || []).map((m) => m.trim()).filter(Boolean))
    );
    if (!paidBy || participants.length === 0) return;

    if (exp.is_settlement) {
      const recipient = participants[0];
      const settleAmt = round2(Number(exp.amount) || 0);
      if (settleAmt <= 0 || recipient === paidBy) return;
      const advance = isAdvanceRow(exp);

      if (pairLedger[paidBy] && pairLedger[recipient]) {
        const beforeOwed = round2(pairLedger[paidBy][recipient] || 0);
        // Only post-trip cross-debt settlements trigger Minimum UPI override;
        // pre-trip advances intentionally leave negative pair balance so future bills cut from them directly.
        if (!advance && settleAmt - beforeOwed > 0.01) {
          hasLumpSumOvershoot = true;
        }
        pairLedger[paidBy][recipient] = round2(beforeOwed - settleAmt);
        pairLedger[recipient][paidBy] = round2(
          (pairLedger[recipient][paidBy] || 0) + settleAmt
        );
        if (advance) {
          pairAdvanceVolume[paidBy][recipient] = round2(
            (pairAdvanceVolume[paidBy][recipient] || 0) + settleAmt
          );
        } else {
          pairSettleVolume[paidBy][recipient] = round2(
            (pairSettleVolume[paidBy][recipient] || 0) + settleAmt
          );
        }
      }

      const payerSummary = summariesByPerson[paidBy];
      const recSummary = summariesByPerson[recipient];
      if (payerSummary) {
        const before = round2(payerSummary.netBalance);
        const after = round2(before + settleAmt);
        if (advance) {
          payerSummary.advancesGiven = round2(
            payerSummary.advancesGiven + settleAmt
          );
        } else {
          payerSummary.settlementsPaid = round2(
            payerSummary.settlementsPaid + settleAmt
          );
        }
        payerSummary.netBalance = after;
        payerSummary.auditHistory.push({
          roundNumber,
          expense: exp,
          isAdvance: advance,
          paidOutOfPocket: settleAmt,
          perPersonShare: 0,
          roundEffect: settleAmt,
          beforeBalance: before,
          afterBalance: after,
          surplusGenerated: 0,
          autoOffsetNote: buildOffsetNote(
            before,
            settleAmt,
            after,
            true,
            advance,
            recipient
          ),
        });
      }
      if (recSummary) {
        const before = round2(recSummary.netBalance);
        const after = round2(before - settleAmt);
        if (advance) {
          recSummary.advancesReceived = round2(
            recSummary.advancesReceived + settleAmt
          );
        } else {
          recSummary.settlementsReceived = round2(
            recSummary.settlementsReceived + settleAmt
          );
        }
        recSummary.netBalance = after;
        recSummary.auditHistory.push({
          roundNumber,
          expense: exp,
          isAdvance: advance,
          paidOutOfPocket: 0,
          perPersonShare: settleAmt,
          roundEffect: -settleAmt,
          beforeBalance: before,
          afterBalance: after,
          surplusGenerated: 0,
          autoOffsetNote: buildOffsetNote(
            before,
            -settleAmt,
            after,
            true,
            advance,
            paidBy
          ),
        });
      }
      return;
    }

    // Standard expense with Option A whole-rupee ceiling rounding
    const split = computeSplitPreview(exp.amount, participants.length);
    totalTripSpend = round2(totalTripSpend + split.realAmount);
    totalRoundingSurplus = round2(totalRoundingSurplus + split.surplusForSavings);

    for (const member of participants) {
      if (member === paidBy) continue;
      if (pairLedger[member] && pairLedger[paidBy]) {
        pairLedger[member][paidBy] = round2(
          (pairLedger[member][paidBy] || 0) + split.perPersonCharge
        );
        pairLedger[paidBy][member] = round2(
          (pairLedger[paidBy][member] || 0) - split.perPersonCharge
        );
        pairDirectedVolume[member][paidBy] = round2(
          (pairDirectedVolume[member][paidBy] || 0) + split.perPersonCharge
        );
      }
    }

    const payerIncluded = participants.includes(paidBy);
    const involved = payerIncluded ? participants : [paidBy, ...participants];

    for (const person of involved) {
      const summary = summariesByPerson[person];
      if (!summary) continue;

      const isPayer = person === paidBy;
      const isSplitter = participants.includes(person);

      const paidReal = isPayer ? split.realAmount : 0;
      const creditCollected = isPayer ? split.chargedTotal : 0;
      const share = isSplitter ? split.perPersonCharge : 0;
      const roundEffect = round2(creditCollected - share);

      if (isPayer) {
        summary.totalPaidOutOfPocket = round2(
          summary.totalPaidOutOfPocket + paidReal
        );
      }
      if (isSplitter) {
        summary.totalChargedShare = round2(summary.totalChargedShare + share);
      }

      const before = round2(summary.netBalance);
      const after = round2(before + roundEffect);
      summary.netBalance = after;

      const entry: PersonAuditEntry = {
        roundNumber,
        expense: exp,
        isAdvance: false,
        paidOutOfPocket: paidReal,
        perPersonShare: share,
        roundEffect,
        beforeBalance: before,
        afterBalance: after,
        surplusGenerated: isPayer ? split.surplusForSavings : 0,
        autoOffsetNote: buildOffsetNote(before, roundEffect, after, false),
      };
      summary.auditHistory.push(entry);
    }
  });

  // Extract direct pairwise debts, mutual auto-canceled pairs, and pre-trip advances
  const rawPairwiseTransfers: SettlementTransfer[] = [];
  const autoOffsetPairs: AutoOffsetPair[] = [];
  const advancePairs: AdvancePairSummary[] = [];

  for (let i = 0; i < allPeople.length; i++) {
    for (let j = i + 1; j < allPeople.length; j++) {
      const a = allPeople[i];
      const b = allPeople[j];
      const aOwesB = round2(pairLedger[a]?.[b] || 0);
      const volAtoB = round2(pairDirectedVolume[a]?.[b] || 0);
      const volBtoA = round2(pairDirectedVolume[b]?.[a] || 0);

      if (volAtoB > 0.01 && volBtoA > 0.01) {
        autoOffsetPairs.push({
          personA: a,
          personB: b,
          canceledAmount: round2(Math.min(volAtoB, volBtoA)),
        });
      }

      const advAtoB = round2(pairAdvanceVolume[a]?.[b] || 0);
      const advBtoA = round2(pairAdvanceVolume[b]?.[a] || 0);
      if (advAtoB > 0.01 || advBtoA > 0.01) {
        const forward = advAtoB >= advBtoA;
        const from = forward ? a : b;
        const to = forward ? b : a;
        const advanceGiven = round2(
          forward ? advAtoB - advBtoA : advBtoA - advAtoB
        );
        advancePairs.push({
          from,
          to,
          advanceGiven,
          billsCutByReceiver: round2(pairDirectedVolume[from]?.[to] || 0),
          billsOwedByReceiver: round2(pairDirectedVolume[to]?.[from] || 0),
          netSettled: round2(
            (pairSettleVolume[from]?.[to] || 0) -
              (pairSettleVolume[to]?.[from] || 0)
          ),
          remainingBalance: round2(pairLedger[to]?.[from] || 0),
        });
      }

      if (aOwesB > 0.01) {
        rawPairwiseTransfers.push({ from: a, to: b, amount: aOwesB });
      } else if (aOwesB < -0.01) {
        rawPairwiseTransfers.push({
          from: b,
          to: a,
          amount: Math.abs(aOwesB),
        });
      }
    }
  }

  // Greedy Debt Simplification (minimum transfers so every netBalance reaches ₹0)
  const creditors: Array<{ name: string; amount: number }> = [];
  const debtors: Array<{ name: string; owed: number }> = [];

  for (const name of allPeople) {
    const bal = round2(summariesByPerson[name].netBalance);
    if (bal > 0.01) {
      creditors.push({ name, amount: bal });
    } else if (bal < -0.01) {
      debtors.push({ name, owed: Math.abs(bal) });
    }
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.owed - a.owed);

  const settlements: SettlementTransfer[] = [];
  let cIdx = 0;
  let dIdx = 0;

  while (cIdx < creditors.length && dIdx < debtors.length) {
    const creditor = creditors[cIdx];
    const debtor = debtors[dIdx];
    const transfer = round2(Math.min(creditor.amount, debtor.owed));

    if (transfer > 0.01) {
      settlements.push({
        from: debtor.name,
        to: creditor.name,
        amount: transfer,
      });
    }

    creditor.amount = round2(creditor.amount - transfer);
    debtor.owed = round2(debtor.owed - transfer);

    if (creditor.amount <= 0.01) cIdx++;
    if (debtor.owed <= 0.01) dIdx++;
  }

  const isAllSettled = settlements.length === 0;
  const pairwiseTransfers = isAllSettled
    ? []
    : hasLumpSumOvershoot
    ? settlements
    : rawPairwiseTransfers;

  // Put newest audit rounds first inside each person's tab while preserving roundNumber (#1, #2...)
  for (const name of allPeople) {
    summariesByPerson[name].auditHistory.reverse();
  }

  return {
    allPeople,
    chronologicalExpenses,
    newestFirstExpenses,
    totalTripSpend,
    totalRoundingSurplus,
    summariesByPerson,
    pairwiseTransfers,
    autoOffsetPairs,
    advancePairs,
    hasAnyAdvances: advancePairs.length > 0,
    settlements,
    isAllSettled,
  };
}
