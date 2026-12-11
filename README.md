# Lekha AI — Multilingual Voice-First Bookkeeping for Indian Micro-Businesses

**Lekha AI** is a voice-first, deterministic bookkeeping web application designed for Indian *kirana* stores, rural shopkeepers, and micro-businesses. Built with a clean, high-contrast, laptop-first fintech interface, it eliminates typing and literacy friction by allowing merchants to record daily sales, operating expenses, and inventory purchases using natural speech across **7 Indian languages**.

* **Live Production App:** [https://lekha-ai-lilac.vercel.app](https://lekha-ai-lilac.vercel.app)
* **GitHub Repository:** [https://github.com/BenAbrahamChacko-REVA/LekhaAI](https://github.com/BenAbrahamChacko-REVA/LekhaAI)
* **Author:** Ben Abraham Chacko (B.Tech IoT, Section A, REVA University)

---

## Table of Contents
1. [Core Capabilities](#core-capabilities)
2. [Supported Languages & Localization Architecture](#supported-languages--localization-architecture)
3. [Technology Stack](#technology-stack)
4. [Authentication & Multi-Tenant Security Lifecycle](#authentication--multi-tenant-security-lifecycle)
5. [Accounting Principles & Financial Integrity](#accounting-principles--financial-integrity)
6. [How to Use Lekha AI](#how-to-use-lekha-ai)
7. [Local Development & Deployment](#local-development--deployment)

---

## Core Capabilities

* **Sarvam AI Voice Bookkeeping (`saaras:v4`):** Capture natural voice commands via the browser's `MediaRecorder` API (up to 30 seconds). Audio is normalized and transcribed server-side using Sarvam AI's Indic speech model, parsed into structured JSON, and presented on an **editable Confirmation Screen** before saving.
* **Real-Time Merchant Dashboard:** Instant visibility into today's sales, operating expenses, inventory purchases, simplified profit estimates, recent transactions, and 6-month performance trends powered by Recharts.
* **Manual Bookkeeping:** Large, accessible controls for rapid manual entry of sales, expenses, and stock restocking with configurable GST rates and payment modes (`Cash`, `UPI`, `Bank Transfer`, `Card`, `Credit`).
* **Transaction Ledger:** Full-text search, multi-criteria filtering (by entry type, payment mode, and date range), daily history grouping, inline editing, and confirmed deletion.
* **Financial Reports & CSV Export:** Simplified Profit & Loss statements, monthly comparative analytics, configurable GST-ready reference summaries, and one-click RFC-4180 CSV exports.
* **Grounded Conversational Bookkeeper:** Natural-language Q&A assistant over your actual recorded transactions—engineered with deterministic integer arithmetic so financial figures are never hallucinated.

---

## Supported Languages & Localization Architecture

Lekha AI supports **7 Indian languages** tailored for regional merchants and code-mixed speech:

| Language | Script | Speech Locale (`saaras:v4`) | UI Dictionary Module |
| :--- | :--- | :--- | :--- |
| **English** | Latin | `en-IN` | `src/lib/i18n/en.ts` |
| **Kannada** | ಕನ್ನಡ | `kn-IN` | `src/lib/i18n/kn.ts` |
| **Malayalam** | മലയാളം | `ml-IN` | `src/lib/i18n/ml.ts` |
| **Tamil** | தமிழ் | `ta-IN` | `src/lib/i18n/ta.ts` |
| **Telugu** | తెలుగు | `te-IN` | `src/lib/i18n/te.ts` |
| **Hindi** | हिन्दी | `hi-IN` | `src/lib/i18n/hi.ts` |
| **Marathi** | मराठी | `mr-IN` | `src/lib/i18n/mr.ts` |

### Why Local Translation Dictionaries?
Instead of relying on slow or unpredictable live AI translation for UI navigation, every interface label, button, category, and financial disclaimer is bundled in **local TypeScript dictionaries**. Switching languages via the header selector updates the entire application instantaneously with zero network latency. Meanwhile, **Sarvam AI Saaras v4** handles native and code-mixed speech (e.g., *"1250 rupayi kirana marata UPI moolaka"*) and normalizes Indic numerals into standard digits.

---

## Technology Stack

* **Frontend Framework:** Next.js 16 (App Router), React, TypeScript
* **Styling & Visualization:** Tailwind CSS, Recharts (responsive financial bar charts), Lucide Icons
* **Speech Recognition AI:** Sarvam AI Speech-to-Text (`saaras:v4`) via server-side REST integration
* **Database & Authentication:** Supabase (PostgreSQL, Supabase Auth, `@supabase/ssr`)
* **Validation & Deterministic Engine:** Zod schema validation + custom integer-paise accounting engine
* **Cloud Hosting:** Vercel Production

---

## Authentication & Multi-Tenant Security Lifecycle

Lekha AI is built with strict financial-grade tenant isolation so every shopkeeper can only view and modify their own ledger:

1. **Sign-Up & Sign-In (`Supabase Auth` + `@supabase/ssr`):**
   * Merchants register or log in using email and password.
   * Session tokens are stored securely in HTTP cookies and refreshed automatically via Next.js server middleware (`proxy.ts`).
2. **Automatic Merchant Profile Provisioning:**
   * Upon account creation in `auth.users`, a PostgreSQL database trigger (`handle_new_merchant` in `supabase/migrations/001_init.sql`) automatically initializes a corresponding record in `public.merchant_profiles` with default business settings.
3. **Server-Side Route Verification & Zod Validation:**
   * Every API endpoint (`/api/transactions`, `/api/profile`, `/api/seed`, `/api/voice/transcribe`, `/api/assistant`) verifies the active user's JWT session server-side using the Supabase SSR client—returning `HTTP 401 Unauthorized` for unauthenticated requests.
   * Incoming transaction payloads are validated with Zod (`src/lib/validation.ts`) before touching the database.
4. **PostgreSQL Row Level Security (RLS):**
   * Both `merchant_profiles` and `transactions` enforce RLS policies (`auth.uid() = merchant_id` and `auth.uid() = id`) alongside explicit `authenticated` role grants. Even if an API query were misconfigured, PostgreSQL blocks cross-merchant reads or writes at the storage engine level.
5. **Zero Client-Side Secret Exposure:**
   * `SARVAM_API_KEY` exists strictly in the server runtime environment and is never bundled into browser JavaScript. No Supabase `service_role` key is ever exposed to the client.

---

## Accounting Principles & Financial Integrity

Lekha AI enforces disciplined bookkeeping conventions suitable for small Indian businesses:

* **Three-Way Entry Separation:** Strictly separates **Revenue (`sale`)**, **Operating Expenses (`expense`)**, and **Inventory Purchases (`inventory_purchase`)**. Inventory restocking is never automatically misclassified as Cost of Goods Sold (COGS).
* **Gross vs. Net Profit Clarity:** Explicitly distinguishes **Gross Profit Estimates** from **Net Profit Estimates**, labeling all profit metrics clearly as simplified operational estimates.
* **Integer-Paise Arithmetic:** All monetary values are stored and aggregated in integer paise (`amount_paise`) inside `src/lib/accounting.ts` to eliminate IEEE-754 floating-point rounding errors.
* **Configurable, Non-Assumed GST:** GST rates ($0\%, 5\%, 12\%, 18\%, 28\%$) are optional and merchant-configurable. GST reports include an explicit disclaimer noting they are internal reference summaries and do not constitute formal GSTR filing compliance.

---

## How to Use Lekha AI

### 1. Access & Onboard
1. Open **[https://lekha-ai-lilac.vercel.app](https://lekha-ai-lilac.vercel.app)**.
2. Create a merchant account or sign in with your credentials.
3. Select your preferred interface language from the top-right **Language Selector**.
4. *(Optional)* If starting with an empty ledger, click **Load Sample Kirana Data** on the Dashboard to populate realistic multi-month store transactions for exploration.

### 2. Record a Transaction by Voice
1. Navigate to **Voice Entry** in the sidebar.
2. Select the spoken language (e.g., **Kannada**, **Hindi**, **Tamil**, or **English**) and click **Start Recording**.
3. Speak naturally—for example:
   * *"Sold groceries worth 1250 rupees via UPI"*
   * *"Bought wholesale rice stock for 4500 rupees by bank transfer"*
   * *"Paid electricity bill 850 rupees in cash"*
4. Click **Stop Recording**. Review the extracted **Entry Type, Amount, Category, Payment Mode, and Date** on the Confirmation Screen, adjust any field if needed, and click **Confirm & Save**.

### 3. Manage Ledger, Reports & Ask Questions
* **Manual Entry:** Use **Add Entry** to log transactions manually with optional GST breakdowns.
* **Transactions:** Filter entries by payment mode, entry type, or date, search descriptions, and edit or delete past records.
* **Reports:** Review monthly comparisons, inspect your Simplified Profit & Loss summary, check GST reference totals, and click **Export CSV** to download your ledger.
* **Bookkeeper Assistant:** Ask questions such as *"What were my total UPI sales this month?"* or *"How much did I spend on inventory?"* to get instant answers calculated directly from your database records.

---

## Local Development & Deployment

### Prerequisites
* Node.js 20+
* A [Supabase](https://supabase.com) project with `supabase/migrations/001_init.sql` executed in the SQL Editor
* A [Sarvam AI](https://www.sarvam.ai) API key (`SARVAM_API_KEY`)

### Environment Variables
Create a `.env.local` file in the project root (see `.env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SARVAM_API_KEY=your-sarvam-ai-api-key
```

### Run Locally
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build and run production bundle
npm run build
npm run start
```

### Push README Update to GitHub
Save this file as `README.md` in `C:\Users\benab\.gemini\antigravity\scratch\lekha-ai` and push it to your repository:
```bash
git add README.md
git commit -m "Docs: Add comprehensive README with auth lifecycle, languages, and usage guide"
git push origin main
```
