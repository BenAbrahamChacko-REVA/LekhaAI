# Lekha AI — Multilingual Bookkeeping for Indian Micro-Businesses

A clean, laptop-first Indian fintech bookkeeping application built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL + Auth + RLS)**, **Sarvam AI Saaras v4**, and **Recharts**.

## Supported Languages
- **UI Dictionaries (Local, Deterministic):** English (`en`), Kannada (`kn`), Malayalam (`ml`), Tamil (`ta`), Telugu (`te`), Hindi (`hi`), Marathi (`mr`).
- **Voice Recognition (Sarvam Saaras v4):** `kn-IN`, `en-IN`, `ml-IN`, `ta-IN`, `te-IN`, `hi-IN`, `mr-IN`.

## Accounting Principles
- **Separated Entry Types:** `sale` (revenue), `expense` (operating costs), and `inventory_purchase` (stock acquisition) are strictly separated in both schema and reports.
- **Inventory ≠ COGS:** Inventory purchases are tracked separately as stock cash outflow and are **never** automatically deducted as Cost of Goods Sold (COGS).
- **Gross vs Net Profit Estimates:** Deterministically calculated in integer paise (`src/lib/accounting.ts`), clearly labeled as *Simplified Estimates*.
- **Configurable GST:** GST is off by default and never assumed; GST summaries explicitly disclaim tax-filing compliance.

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SARVAM_API_KEY` (server-side only; never exposed to the browser)

3. **Apply Supabase Schema & RLS:**
   Run `supabase/migrations/001_init.sql` in your Supabase project's SQL Editor.

4. **Run locally:**
   ```bash
   npm run dev
   ```

5. **Build for Vercel:**
   ```bash
   npm run build
   ```
