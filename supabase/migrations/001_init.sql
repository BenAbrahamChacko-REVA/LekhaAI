-- Lekha AI Database Schema & Row Level Security (RLS)
-- Run this migration in your Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Merchant Profiles
CREATE TABLE IF NOT EXISTS public.merchant_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL DEFAULT 'Sri Lakshmi Kirana Store',
  owner_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  preferred_language TEXT NOT NULL DEFAULT 'en'
    CHECK (preferred_language IN ('en', 'kn', 'ml', 'ta', 'te', 'hi', 'mr')),
  gst_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  gstin TEXT NOT NULL DEFAULT '',
  default_gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00
    CHECK (default_gst_rate >= 0 AND default_gst_rate <= 28),
  estimated_cogs_pct NUMERIC(5,2) NULL
    CHECK (estimated_cogs_pct IS NULL OR (estimated_cogs_pct >= 0 AND estimated_cogs_pct <= 100)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Bookkeeping Transactions
-- Accounting Rule: Separates 'sale' (revenue), 'expense' (operating cost),
-- and 'inventory_purchase' (stock acquisition, NOT automatically treated as COGS).
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL
    CHECK (entry_type IN ('sale', 'expense', 'inventory_purchase')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0 AND amount <= 100000000),
  category TEXT NOT NULL CHECK (char_length(trim(category)) > 0 AND char_length(category) <= 60),
  payment_mode TEXT NOT NULL
    CHECK (payment_mode IN ('cash', 'upi', 'card', 'bank_transfer', 'credit')),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 240),
  source TEXT NOT NULL DEFAULT 'manual'
    CHECK (source IN ('manual', 'voice', 'seed')),
  spoken_language TEXT NULL,
  transcript TEXT NULL,
  gst_applicable BOOLEAN NOT NULL DEFAULT FALSE,
  gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (gst_rate >= 0 AND gst_rate <= 28),
  taxable_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (taxable_amount >= 0),
  gst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (gst_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common dashboard & reporting queries
CREATE INDEX IF NOT EXISTS idx_transactions_merchant_date
  ON public.transactions (merchant_id, transaction_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_merchant_type
  ON public.transactions (merchant_id, entry_type);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_merchant_profiles_updated_at ON public.merchant_profiles;
CREATE TRIGGER trg_merchant_profiles_updated_at
  BEFORE UPDATE ON public.merchant_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_transactions_updated_at ON public.transactions;
CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create merchant profile on user sign-up
CREATE OR REPLACE FUNCTION public.handle_new_merchant()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.merchant_profiles (id, business_name, owner_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'business_name', 'My Kirana Store'),
    COALESCE(NEW.raw_user_meta_data->>'owner_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_merchant();

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.merchant_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Merchant Profiles Policies: strict per-user isolation
DROP POLICY IF EXISTS "Merchants can view own profile" ON public.merchant_profiles;
CREATE POLICY "Merchants can view own profile"
  ON public.merchant_profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Merchants can insert own profile" ON public.merchant_profiles;
CREATE POLICY "Merchants can insert own profile"
  ON public.merchant_profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Merchants can update own profile" ON public.merchant_profiles;
CREATE POLICY "Merchants can update own profile"
  ON public.merchant_profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Transactions Policies: strict per-merchant isolation
DROP POLICY IF EXISTS "Merchants can view own transactions" ON public.transactions;
CREATE POLICY "Merchants can view own transactions"
  ON public.transactions FOR SELECT
  USING (auth.uid() = merchant_id);

DROP POLICY IF EXISTS "Merchants can insert own transactions" ON public.transactions;
CREATE POLICY "Merchants can insert own transactions"
  ON public.transactions FOR INSERT
  WITH CHECK (auth.uid() = merchant_id);

DROP POLICY IF EXISTS "Merchants can update own transactions" ON public.transactions;
CREATE POLICY "Merchants can update own transactions"
  ON public.transactions FOR UPDATE
  USING (auth.uid() = merchant_id)
  WITH CHECK (auth.uid() = merchant_id);

DROP POLICY IF EXISTS "Merchants can delete own transactions" ON public.transactions;
CREATE POLICY "Merchants can delete own transactions"
  ON public.transactions FOR DELETE
  USING (auth.uid() = merchant_id);
