# TripSplit — Real-Time Group Expense Splitter PWA

Mobile-first Next.js (App Router) Progressive Web App for group trip expense splitting with real-time Supabase Postgres sync, whole-rupee Option A rounding into a private Admin Savings Jar, greedy UPI transfer simplification, and round-by-round anti-scam audit history.

## Features
- **Live Read-Only View for Friends:** All 8 members (`Rijul`, `Debajit`, `Rishabh`, `Ruchita`, `Hetika`, `Heet`, `Neil`, `Arsh`) watch balances, direct transfers, and round-by-round proof history live with zero login.
- **Admin Mode (Rijul Only):** Supabase Auth + Row-Level Security restricts expense additions, settlements, preset updates, deletions, and the Private Savings Jar to the Admin account (`rijuljain111@gmail.com`).
- **Any Payer + Flexible Groups:** One-tap `Borivali 4`, `Mumbai 6`, `IIT Bombay 8`, individual name toggles, and custom/random payer entry.
- **Anti-Scam Auto-Offset Proof History:** Chronological running balances inside every member tab prove exactly when subsequent rounds cancel earlier debt down to `₹0`.
- **Option A Whole-Rupee Savings Jar:** Odd splits round up (`Math.ceil`), placing the surplus cleanly into the Admin-only `savings_ledger` table for end-of-trip distribution (`÷ 8`).

## Run Locally
```powershell
cd d:\Coding\tripsplit
copy .env.example .env.local
# Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local
npm install
npm run dev
```
