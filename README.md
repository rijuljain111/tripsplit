# TripSplit — Real-Time Group Expense Splitter (PWA)

[![Live App](https://img.shields.io/badge/Live%20Demo-tripsplit--khaki.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://tripsplit-khaki.vercel.app)

> **Live App:** [https://tripsplit-khaki.vercel.app](https://tripsplit-khaki.vercel.app)
>
> **Backend status note:** The original free-tier Supabase database slot used by TripSplit was later reassigned to [NeuroPulse 3D](https://neuropulse-3d.vercel.app). The app does not use a mock or `localStorage` fallback—if Supabase environment variables or tables (`expenses`, `trip_presets`, `savings_ledger`) are absent, it displays a banner error until reconnected to a Supabase project.

**TripSplit** is a mobile-first Next.js Progressive Web App (PWA) for group trip accounting built around **whole-rupee Option A rounding into a private Savings Jar**, **pre-trip advances**, **dual settlement views (Direct By Bill vs Minimum UPI)**, **mutual bill auto-cancellation**, and **round-by-round running-balance proof history**.

---

## Accounting Theory & Algorithms (`src/lib/settlement.ts`)

### 1. Option A Whole-Rupee Ceiling Rounding & Savings Jar
Dividing ₹100 among 3 friends produces awkward paise (`₹33.33…`). TripSplit rounds each person's share **up** to the next whole rupee and routes the extra fraction into a private end-of-trip **Savings Jar**:

$$\text{perPersonCharge} = \left\lceil \frac{\text{realAmount}}{k} \right\rceil$$
$$\text{chargedTotal} = \text{perPersonCharge} \times k$$
$$\text{surplusForSavings} = \max(0,\; \text{chargedTotal} - \text{realAmount})$$

- The **payer** is credited `chargedTotal` (not just `realAmount`) and debited `perPersonCharge` if included in `split_between`.
- Each other participant is debited `perPersonCharge`.
- Therefore, net friend balances **sum strictly to zero** (`Σ netBalance = 0`), while the rounding surplus is written to `savings_ledger` (`entry_type: "rounding_surplus"`, linked to `expense_id`).
- At trip end, the admin can split the jar across either the **8 core members (`core8`)** or **all active members (`all`)**, refunding `Math.floor(totalSavingsBalance / divisor)` per person.

### 2. Dual Settlement Engines
All entries are sorted chronologically by `Date.parse(created_at)` (tie-broken by `id`) to populate both a **directed volume matrix** (`pairDirectedVolume`) and a **signed pairwise ledger** (`pairLedger[A][B] = -pairLedger[B][A]`):

- **Direct By Bill (`pairwise`):** shows exact friend-to-friend debts directly from the pairwise ledger grouped by creditor (automatically switches to simplified transfers only when a non-advance lump-sum settlement overshoots a pair balance by `> ₹0.01`).
- **Minimum UPI (`simplified`):** classic greedy two-pointer debt simplification:
  1. Partition members into **Creditors** (`netBalance > 0.01`, sorted descending) and **Debtors** (`netBalance < -0.01`, sorted descending by owed amount).
  2. Repeatedly match the largest remaining debtor with the largest remaining creditor for `min(creditor.amount, debtor.owed)`, driving everyone within `±₹0.01` with minimal total UPI transfers.

### 3. Pre-Trip Advances (Wallet Deduction Model)
Friends paying upfront before a trip are stored in `expenses` with `is_settlement: true`, `split_between: [recipient]`, and `description` equal to `"Advance"` or starting with `"Advance:"`:
- Unlike post-trip lump-sum settlements, **advances do not trigger `hasLumpSumOvershoot`**, so subsequent bills paid by the receiver deduct smoothly from the held advance in **Direct By Bill** view.
- Unspent advance balances render clearly as `"Unused Advance"` / `"holds / returns"` with a **Refund / Settle** action.

### 4. Mutual Auto-Offset & Anti-Scam Audit Proof
- Whenever `pairDirectedVolume[A][B] > 0.01` **and** `pairDirectedVolume[B][A] > 0.01`, TripSplit logs an `AutoOffsetPair` showing `canceledAmount = min(volAtoB, volBtoA)` so both parties see why mutual debts vanished automatically.
- Every member tab includes a **Round-by-Round Balance History** (`#roundNumber`, paid out of pocket, share, net round effect, `beforeBalance → afterBalance`, rounding surplus generated, and auto-offset notes), displayed newest-first while preserving original chronological round numbers.

### 5. Group Presets, Extra Friends & Ad-Hoc Chips
- **8 Core Members:** `Rijul`, `Debajit`, `Rishabh`, `Ruchita`, `Hetika`, `Heet`, `Neil`, `Arsh`.
- **Presets (`trip_presets`):** `Borivali 4`, `Mumbai 6`, and `IIT Bombay 8` (editable in settings).
- **Dynamic Extra Friends:** stored under `trip_presets` row `id = "extra_friends"` — supports batch add, rename (propagated across `expenses` and presets), and safe removal (retains historical tabs if referenced in past bills).
- **Other / Random Person:** one-off payers, advance parties, and comma-separated ad-hoc split chips without permanently polluting preset groups.

---

## Access Model & Realtime PWA

- **Public Viewer Mode (zero login):** anyone with the link can inspect All/Final Bill, individual tabs, settlement plans, and audit logs in real time via Supabase Realtime (`postgres_changes` channel `tripsplit-realtime` plus window `focus` refetch).
- **Admin Mode (single owner):** authenticated via Supabase Auth email/password. Only the owner session unlocks Add Expense, Record Advance, Settle/Refund, Delete, Presets, Extra Friends, and the Private Savings Jar (`savings_ledger` is only queried when authenticated as admin; RLS enforces write isolation server-side when configured on Supabase).
- **PWA (`public/manifest.json`, `public/sw.js` v2):** `display: "standalone"`, maskable 192/512 PNG icons, and **pure network-first pass-through with zero caching** so live shared balances are never stale.

---

## Tech Stack

- **Framework:** Next.js `15.5` (App Router), React `19`, TypeScript `5.8`
- **Styling & Icons:** Tailwind CSS `3.4`, Lucide React
- **Backend / Realtime:** Supabase JS `2.49` (`expenses`, `trip_presets`, `savings_ledger` tables — SQL migrations are not stored in this repo)

---

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Required | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required | Supabase publishable/anon key (paired with RLS policies) |

---

## Run Locally

```bash
copy .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```

Build & lint:

```bash
npm run build
npm run start
npm run lint
```

---

## Author

Built by **Rijul Jain** · Computer Science & Bioscience, Uka Tarsadia University, Bardoli  
Portfolio: [https://rijul-jain.vercel.app](https://rijul-jain.vercel.app)
