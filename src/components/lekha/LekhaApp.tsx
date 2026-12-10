'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  MessageSquareText,
  Mic,
  PlusCircle,
  Settings,
} from 'lucide-react';
import { AssistantView } from './AssistantView';
import { AuthPanel } from './AuthPanel';
import { DashboardView } from './DashboardView';
import { LanguageSelector } from './LanguageSelector';
import { ManualEntryView } from './ManualEntryView';
import { ReportsView } from './ReportsView';
import { SettingsView } from './SettingsView';
import { TransactionsView } from './TransactionsView';
import { VoiceBookkeeperView } from './VoiceBookkeeperView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { computeGstBreakdown } from '@/lib/accounting';
import { getDictionary } from '@/lib/i18n';
import { DEMO_MERCHANT_PROFILE, buildSampleTransactions } from '@/lib/sample-data';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  BookkeepingTransaction,
  LanguageCode,
  MerchantProfile,
  TransactionDraft,
} from '@/lib/types';

type ActiveTab =
  | 'dashboard'
  | 'voice'
  | 'manual'
  | 'transactions'
  | 'reports'
  | 'assistant'
  | 'settings';

interface LekhaAppProps {
  supabaseConfigured: boolean;
  sarvamConfigured: boolean;
  initialAuthenticated: boolean;
}

const DEMO_STORAGE_TX_KEY = 'lekha_ai_demo_transactions_v1';
const DEMO_STORAGE_PROFILE_KEY = 'lekha_ai_demo_profile_v1';
const LANG_STORAGE_KEY = 'lekha_ai_language_v1';

export function LekhaApp({
  supabaseConfigured,
  sarvamConfigured,
  initialAuthenticated,
}: LekhaAppProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [demoMode, setDemoMode] = useState(!supabaseConfigured);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [lang, setLang] = useState<LanguageCode>('en');

  const [profile, setProfile] = useState<MerchantProfile>(DEMO_MERCHANT_PROFILE);
  const [transactions, setTransactions] = useState<BookkeepingTransaction[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const dict = getDictionary(lang);

  // Restore saved UI language without synchronous setState in effect
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const saved = window.localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
        if (saved && ['en', 'kn', 'ml', 'ta', 'te', 'hi', 'mr'].includes(saved)) {
          setLang(saved);
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadSupabaseData = useCallback(async () => {
    if (!supabaseConfigured) return;
    await Promise.resolve();
    setLoadingData(true);
    try {
      const [txRes, profRes] = await Promise.all([
        fetch('/api/transactions'),
        fetch('/api/profile'),
      ]);

      if (txRes.status === 401 || profRes.status === 401) {
        setAuthenticated(false);
        return;
      }

      if (txRes.ok) {
        const txJson = await txRes.json();
        setTransactions(
          (txJson.transactions ?? []).map((t: BookkeepingTransaction) => ({
            ...t,
            amount: Number(t.amount),
            gst_rate: Number(t.gst_rate ?? 0),
            taxable_amount: Number(t.taxable_amount ?? t.amount),
            gst_amount: Number(t.gst_amount ?? 0),
          }))
        );
      }

      if (profRes.ok) {
        const profJson = await profRes.json();
        if (profJson.profile) {
          setProfile(profJson.profile);
          if (profJson.profile.preferred_language) {
            setLang(profJson.profile.preferred_language);
          }
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, [supabaseConfigured]);

  // Load initial data (Supabase if authenticated, else local Demo storage)
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (supabaseConfigured && authenticated) {
        void loadSupabaseData();
      } else if (!supabaseConfigured && demoMode) {
        try {
          const savedTx = window.localStorage.getItem(DEMO_STORAGE_TX_KEY);
          const savedProf = window.localStorage.getItem(DEMO_STORAGE_PROFILE_KEY);
          if (savedTx) {
            setTransactions(JSON.parse(savedTx));
          } else {
            const seeded = buildSampleTransactions('demo-merchant');
            setTransactions(seeded);
            window.localStorage.setItem(DEMO_STORAGE_TX_KEY, JSON.stringify(seeded));
          }
          if (savedProf) {
            setProfile(JSON.parse(savedProf));
          } else {
            window.localStorage.setItem(
              DEMO_STORAGE_PROFILE_KEY,
              JSON.stringify(DEMO_MERCHANT_PROFILE)
            );
          }
        } catch {
          setTransactions(buildSampleTransactions('demo-merchant'));
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [supabaseConfigured, authenticated, demoMode, loadSupabaseData]);

  function persistDemoTransactions(next: BookkeepingTransaction[]) {
    setTransactions(next);
    try {
      window.localStorage.setItem(DEMO_STORAGE_TX_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  async function handleLangChange(nextLang: LanguageCode) {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore
    }
    const updatedProfile = { ...profile, preferred_language: nextLang };
    setProfile(updatedProfile);
    if (supabaseConfigured && authenticated) {
      await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedProfile),
      }).catch(() => {});
    } else if (!supabaseConfigured) {
      try {
        window.localStorage.setItem(DEMO_STORAGE_PROFILE_KEY, JSON.stringify(updatedProfile));
      } catch {
        // Ignore
      }
    }
  }

  async function handleSaveTransaction(draft: TransactionDraft) {
    if (supabaseConfigured && authenticated) {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save transaction');
      }
      const created: BookkeepingTransaction = {
        ...data.transaction,
        amount: Number(data.transaction.amount),
        gst_rate: Number(data.transaction.gst_rate ?? 0),
        taxable_amount: Number(data.transaction.taxable_amount ?? data.transaction.amount),
        gst_amount: Number(data.transaction.gst_amount ?? 0),
      };
      setTransactions((prev) =>
        [created, ...prev].sort((a, b) =>
          a.transaction_date < b.transaction_date ? 1 : -1
        )
      );
      return;
    }

    // Demo mode local persistence
    const gst = computeGstBreakdown(draft.amount, draft.gst_applicable, draft.gst_rate);
    const created: BookkeepingTransaction = {
      id: `demo-${Date.now()}`,
      merchant_id: 'demo-merchant',
      entry_type: draft.entry_type,
      amount: Number(draft.amount.toFixed(2)),
      category: draft.category,
      payment_mode: draft.payment_mode,
      transaction_date: draft.transaction_date,
      description: draft.description,
      source: draft.source,
      spoken_language: draft.spoken_language ?? null,
      transcript: draft.transcript ?? null,
      gst_applicable: gst.gst_applicable,
      gst_rate: gst.gst_rate,
      taxable_amount: gst.taxable_amount,
      gst_amount: gst.gst_amount,
      created_at: new Date().toISOString(),
    };
    const next = [created, ...transactions].sort((a, b) =>
      a.transaction_date < b.transaction_date ? 1 : -1
    );
    persistDemoTransactions(next);
  }

  async function handleUpdateTransaction(id: string, draft: TransactionDraft) {
    if (supabaseConfigured && authenticated) {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      const updated: BookkeepingTransaction = {
        ...data.transaction,
        amount: Number(data.transaction.amount),
        gst_rate: Number(data.transaction.gst_rate ?? 0),
        taxable_amount: Number(data.transaction.taxable_amount ?? data.transaction.amount),
        gst_amount: Number(data.transaction.gst_amount ?? 0),
      };
      setTransactions((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return;
    }

    const gst = computeGstBreakdown(draft.amount, draft.gst_applicable, draft.gst_rate);
    const next = transactions.map((t) =>
      t.id === id
        ? {
            ...t,
            ...draft,
            amount: Number(draft.amount.toFixed(2)),
            gst_applicable: gst.gst_applicable,
            gst_rate: gst.gst_rate,
            taxable_amount: gst.taxable_amount,
            gst_amount: gst.gst_amount,
          }
        : t
    );
    persistDemoTransactions(next);
  }

  async function handleDeleteTransaction(id: string) {
    if (supabaseConfigured && authenticated) {
      const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Delete failed');
      }
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      return;
    }

    persistDemoTransactions(transactions.filter((t) => t.id !== id));
  }

  async function handleSaveProfile(nextProfile: MerchantProfile) {
    if (supabaseConfigured && authenticated) {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextProfile),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update settings');
      setProfile(data.profile);
      return;
    }

    setProfile(nextProfile);
    try {
      window.localStorage.setItem(DEMO_STORAGE_PROFILE_KEY, JSON.stringify(nextProfile));
    } catch {
      // Ignore
    }
  }

  async function handleLoadSampleData() {
    setLoadingSample(true);
    try {
      if (supabaseConfigured && authenticated) {
        const res = await fetch('/api/seed', { method: 'POST' });
        if (res.ok) {
          await loadSupabaseData();
        }
      } else {
        persistDemoTransactions(buildSampleTransactions('demo-merchant'));
      }
    } finally {
      setLoadingSample(false);
    }
  }

  async function handleSignOut() {
    if (!supabaseConfigured) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    setAuthenticated(false);
    setTransactions([]);
  }

  if (supabaseConfigured && !authenticated) {
    return (
      <AuthPanel
        dict={dict}
        lang={lang}
        onLangChange={handleLangChange}
        supabaseConfigured={supabaseConfigured}
        sarvamConfigured={sarvamConfigured}
        onEnterDemoMode={() => setDemoMode(true)}
        onAuthSuccess={() => {
          setAuthenticated(true);
          loadSupabaseData();
        }}
      />
    );
  }

  if (!supabaseConfigured && !demoMode) {
    return (
      <AuthPanel
        dict={dict}
        lang={lang}
        onLangChange={handleLangChange}
        supabaseConfigured={supabaseConfigured}
        sarvamConfigured={sarvamConfigured}
        onEnterDemoMode={() => setDemoMode(true)}
        onAuthSuccess={() => {}}
      />
    );
  }

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: dict.nav.dashboard, icon: LayoutDashboard },
    { id: 'voice', label: dict.nav.voice, icon: Mic },
    { id: 'manual', label: dict.nav.manual, icon: PlusCircle },
    { id: 'transactions', label: dict.nav.transactions, icon: ListOrdered },
    { id: 'reports', label: dict.nav.reports, icon: BarChart3 },
    { id: 'assistant', label: dict.nav.assistant, icon: MessageSquareText },
    { id: 'settings', label: dict.nav.settings, icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#18181b] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e4dfd3] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532d] text-white">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight text-[#14532d]">
                  {dict.appName}
                </span>
                {!supabaseConfigured && (
                  <Badge variant="amber" className="hidden sm:inline-flex">
                    Demo Sandbox
                  </Badge>
                )}
              </div>
              <p className="text-xs text-[#52525b] hidden md:block">{profile.business_name}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSelector
              value={lang}
              onChange={handleLangChange}
              label={dict.languageLabel}
            />
            {supabaseConfigured && authenticated && (
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">{dict.auth.signOut}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Honest Demo/Setup Banner when Supabase isn't configured */}
      {!supabaseConfigured && (
        <div className="border-b border-[#fde68a] bg-[#fef3c7] px-4 py-2 text-xs text-[#92400e]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{dict.auth.demoBannerTitle}:</strong> {dict.auth.demoBannerDesc}
            </span>
            {!sarvamConfigured && (
              <span className="font-semibold">
                SARVAM_API_KEY missing for live mic audio transcription.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Laptop-First Sidebar + Main Workspace */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64">
          <nav
            aria-label="Primary navigation"
            className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#e4dfd3] bg-white p-2 lg:flex-col lg:sticky lg:top-20"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14532d] text-white'
                      : 'text-[#3f3f46] hover:bg-[#f4f1ea] hover:text-[#18181b]'
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? 'text-white' : 'text-[#14532d]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          {loadingData ? (
            <div className="rounded-2xl border border-[#e4dfd3] bg-white p-12 text-center text-base text-[#52525b]">
              {dict.common.loading}
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  dict={dict}
                  transactions={transactions}
                  profile={profile}
                  onNavigate={(tab) => setActiveTab(tab)}
                  onLoadSampleData={handleLoadSampleData}
                  loadingSample={loadingSample}
                />
              )}
              {activeTab === 'voice' && (
                <VoiceBookkeeperView
                  dict={dict}
                  uiLang={lang}
                  sarvamConfigured={sarvamConfigured}
                  onSaveTransaction={handleSaveTransaction}
                />
              )}
              {activeTab === 'manual' && (
                <ManualEntryView
                  dict={dict}
                  profile={profile}
                  onSaveTransaction={handleSaveTransaction}
                />
              )}
              {activeTab === 'transactions' && (
                <TransactionsView
                  dict={dict}
                  transactions={transactions}
                  onUpdateTransaction={handleUpdateTransaction}
                  onDeleteTransaction={handleDeleteTransaction}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsView
                  dict={dict}
                  transactions={transactions}
                  profile={profile}
                />
              )}
              {activeTab === 'assistant' && (
                <AssistantView
                  dict={dict}
                  transactions={transactions}
                  profile={profile}
                  isDemoMode={!supabaseConfigured}
                />
              )}
              {activeTab === 'settings' && (
                <SettingsView
                  dict={dict}
                  profile={profile}
                  supabaseConfigured={supabaseConfigured}
                  sarvamConfigured={sarvamConfigured}
                  onSaveProfile={handleSaveProfile}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
