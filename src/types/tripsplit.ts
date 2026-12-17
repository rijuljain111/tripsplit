export const CORE_MEMBERS = [
  "Rijul",
  "Debajit",
  "Rishabh",
  "Ruchita",
  "Hetika",
  "Heet",
  "Neil",
  "Arsh",
] as const;

export const EXTRA_FRIENDS_ROW_ID = "extra_friends";

export type CoreMember = (typeof CORE_MEMBERS)[number];

export interface ExpenseRow {
  id: string;
  description: string;
  amount: number;
  paid_by: string;
  split_between: string[];
  is_settlement: boolean;
  created_at: string;
}

export interface TripPreset {
  id: string;
  label: string;
  members: string[];
  updated_at?: string;
}

export interface SavingsEntry {
  id: string;
  expense_id: string | null;
  entry_type: "rounding_surplus" | "manual_add" | "payout";
  note: string;
  amount: number;
  created_at: string;
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amount: number;
}

export interface AutoOffsetPair {
  personA: string;
  personB: string;
  canceledAmount: number;
}

export interface PersonAuditEntry {
  roundNumber: number;
  expense: ExpenseRow;
  isAdvance: boolean;
  paidOutOfPocket: number;
  perPersonShare: number;
  roundEffect: number;
  beforeBalance: number;
  afterBalance: number;
  surplusGenerated: number;
  autoOffsetNote: string | null;
}

export interface PersonSummary {
  name: string;
  totalPaidOutOfPocket: number;
  totalChargedShare: number;
  advancesGiven: number;
  advancesReceived: number;
  settlementsPaid: number;
  settlementsReceived: number;
  netBalance: number;
  auditHistory: PersonAuditEntry[];
}

export interface AdvancePairSummary {
  from: string;
  to: string;
  advanceGiven: number;
  billsCutByReceiver: number;
  billsOwedByReceiver: number;
  netSettled: number;
  remainingBalance: number;
}

export interface TripComputation {
  allPeople: string[];
  chronologicalExpenses: ExpenseRow[];
  newestFirstExpenses: ExpenseRow[];
  totalTripSpend: number;
  totalRoundingSurplus: number;
  summariesByPerson: Record<string, PersonSummary>;
  pairwiseTransfers: SettlementTransfer[];
  autoOffsetPairs: AutoOffsetPair[];
  advancePairs: AdvancePairSummary[];
  hasAnyAdvances: boolean;
  settlements: SettlementTransfer[];
  isAllSettled: boolean;
}
