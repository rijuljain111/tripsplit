import {
  CORE_MEMBERS,
  type AutoOffsetPair,
  type ExpenseRow,
  type PersonAuditEntry,
  type PersonSummary,
  type SettlementTransfer,
  type TripComputation,
} from "@/types/tripsplit";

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
  isSettlement: boolean
): string | null {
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
    if (after < -0.01) {
      return `Used +${formatRupees(before)} credit; now owe ${formatRupees(Math.abs(after))}`;
    }
  }
  return null;
}

export function computeTripState(expenses: ExpenseRow[]): TripComputation {
  const chronologicalExpenses = [...expenses].sort((a, b) => {
    const tA = Date.parse(a.created_at) || 0;
    const tB = Date.parse(b.created_at) || 0;
    if (tA !== tB) return tA - tB;
    return a.id.localeCompare(b.id);
  });

  const newestFirstExpenses = [...chronologicalExpenses].reverse();

  // Preserve the 8 core friends first, then append any custom guest payers cleanly
  const peopleSet = new Set<string>(CORE_MEMBERS);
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
  for (const a of allPeople) {
    pairLedger[a] = {};
    pairDirectedVolume[a] = {};
    for (const b of allPeople) {
      pairLedger[a][b] = 0;
      pairDirectedVolume[a][b] = 0;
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

      if (pairLedger[paidBy] && pairLedger[recipient]) {
        const beforeOwed = round2(pairLedger[paidBy][recipient] || 0);
        if (settleAmt - beforeOwed > 0.01) {
          hasLumpSumOvershoot = true;
        }
        pairLedger[paidBy][recipient] = round2(beforeOwed - settleAmt);
        pairLedger[recipient][paidBy] = round2(
          (pairLedger[recipient][paidBy] || 0) + settleAmt
        );
      }

      const payerSummary = summariesByPerson[paidBy];
      const recSummary = summariesByPerson[recipient];
      if (payerSummary) {
        const before = round2(payerSummary.netBalance);
        const after = round2(before + settleAmt);
        payerSummary.settlementsPaid = round2(
          payerSummary.settlementsPaid + settleAmt
        );
        payerSummary.netBalance = after;
        payerSummary.auditHistory.push({
          roundNumber,
          expense: exp,
          paidOutOfPocket: settleAmt,
          perPersonShare: 0,
          roundEffect: settleAmt,
          beforeBalance: before,
          afterBalance: after,
          surplusGenerated: 0,
          autoOffsetNote: buildOffsetNote(before, settleAmt, after, true),
        });
      }
      if (recSummary) {
        const before = round2(recSummary.netBalance);
        const after = round2(before - settleAmt);
        recSummary.settlementsReceived = round2(
          recSummary.settlementsReceived + settleAmt
        );
        recSummary.netBalance = after;
        recSummary.auditHistory.push({
          roundNumber,
          expense: exp,
          paidOutOfPocket: 0,
          perPersonShare: settleAmt,
          roundEffect: -settleAmt,
          beforeBalance: before,
          afterBalance: after,
          surplusGenerated: 0,
          autoOffsetNote: buildOffsetNote(before, -settleAmt, after, true),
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

  // Extract direct pairwise debts and mutual auto-canceled pairs
  const rawPairwiseTransfers: SettlementTransfer[] = [];
  const autoOffsetPairs: AutoOffsetPair[] = [];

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
    settlements,
    isAllSettled,
  };
}
