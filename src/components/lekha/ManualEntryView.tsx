'use client';

import React, { useState } from 'react';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import { TransactionFormFields } from './TransactionFormFields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getTodayISO } from '@/lib/accounting';
import type { Dictionary } from '@/lib/i18n';
import type { MerchantProfile, TransactionDraft } from '@/lib/types';

interface ManualEntryViewProps {
  dict: Dictionary;
  profile: MerchantProfile;
  onSaveTransaction: (draft: TransactionDraft) => Promise<void>;
}

function createInitialDraft(profile: MerchantProfile): TransactionDraft {
  return {
    entry_type: 'sale',
    amount: 0,
    category: 'Groceries & Staples',
    payment_mode: 'cash',
    transaction_date: getTodayISO(),
    description: '',
    source: 'manual',
    gst_applicable: false,
    gst_rate: profile.gst_enabled ? profile.default_gst_rate : 0,
  };
}

export function ManualEntryView({ dict, profile, onSaveTransaction }: ManualEntryViewProps) {
  const [draft, setDraft] = useState<TransactionDraft>(() => createInitialDraft(profile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);

    if (!Number.isFinite(draft.amount) || draft.amount <= 0) {
      setError('Please enter a valid positive amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await onSaveTransaction(draft);
      setSavedBanner(true);
      setDraft(createInitialDraft(profile));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <PlusCircle className="h-6 w-6 text-[#14532d]" />
            <div>
              <CardTitle className="text-2xl">{dict.manual.title}</CardTitle>
              <CardDescription className="text-base">{dict.manual.subtitle}</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <TransactionFormFields
              value={draft}
              onChange={setDraft}
              dict={dict}
              showGstToggle={true}
            />

            {error && (
              <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#991b1b]">
                {error}
              </div>
            )}

            {savedBanner && (
              <div className="flex items-center gap-2 rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] px-4 py-3 text-sm font-semibold text-[#14532d]">
                <CheckCircle2 className="h-5 w-5" />
                <span>{dict.manual.savedSuccess}</span>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={saving}>
              {saving ? dict.manual.savingBtn : dict.manual.saveEntryBtn}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
