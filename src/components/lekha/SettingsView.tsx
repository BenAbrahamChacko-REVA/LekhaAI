'use client';

import React, { useState } from 'react';
import { CheckCircle2, Lock, Settings } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { Dictionary } from '@/lib/i18n';
import type { MerchantProfile } from '@/lib/types';
import { ALLOWED_GST_RATES } from '@/lib/validation';

interface SettingsViewProps {
  dict: Dictionary;
  profile: MerchantProfile;
  supabaseConfigured: boolean;
  sarvamConfigured: boolean;
  onSaveProfile: (next: MerchantProfile) => Promise<void>;
}

export function SettingsView({
  dict,
  profile,
  supabaseConfigured,
  sarvamConfigured,
  onSaveProfile,
}: SettingsViewProps) {
  const [form, setForm] = useState<MerchantProfile>(profile);
  const [cogsInput, setCogsInput] = useState<string>(
    profile.estimated_cogs_pct !== null && profile.estimated_cogs_pct !== undefined
      ? String(profile.estimated_cogs_pct)
      : ''
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    const parsedCogs =
      cogsInput.trim() === '' ? null : Math.min(100, Math.max(0, Number(cogsInput)));

    try {
      await onSaveProfile({
        ...form,
        estimated_cogs_pct: parsedCogs !== null && Number.isFinite(parsedCogs) ? parsedCogs : null,
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <Settings className="h-6 w-6 text-[#14532d]" />
            <div>
              <CardTitle className="text-2xl">{dict.settings.title}</CardTitle>
              <CardDescription className="text-base">{dict.settings.subtitle}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="s-bname">{dict.settings.businessName}</Label>
                <Input
                  id="s-bname"
                  required
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="s-oname">{dict.settings.ownerName}</Label>
                <Input
                  id="s-oname"
                  value={form.owner_name}
                  onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="s-phone">{dict.settings.phone}</Label>
              <Input
                id="s-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="rounded-xl border border-[#e4dfd3] bg-[#faf8f4] p-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="s-gst-enabled">{dict.settings.gstEnabled}</Label>
                <Switch
                  id="s-gst-enabled"
                  checked={form.gst_enabled}
                  onCheckedChange={(checked) => setForm({ ...form, gst_enabled: checked })}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="s-gstin">{dict.settings.gstin}</Label>
                  <Input
                    id="s-gstin"
                    maxLength={15}
                    value={form.gstin}
                    onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                    placeholder="29ABCDE1234F1Z5"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{dict.settings.defaultGstRate}</Label>
                  <Select
                    value={String(form.default_gst_rate)}
                    onValueChange={(v) => setForm({ ...form, default_gst_rate: Number(v) })}
                  >
                    <SelectTrigger className="bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALLOWED_GST_RATES.map((rate) => (
                        <SelectItem key={rate} value={String(rate)}>
                          {rate}%
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="s-cogs">{dict.settings.cogsPctLabel}</Label>
              <Input
                id="s-cogs"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={cogsInput}
                onChange={(e) => setCogsInput(e.target.value)}
                placeholder="e.g. 75 (or leave empty)"
              />
              <p className="text-xs text-[#52525b]">{dict.settings.cogsPctHelp}</p>
            </div>

            {error && (
              <p className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]">
                {error}
              </p>
            )}

            {saved && (
              <div className="flex items-center gap-2 rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] px-4 py-3 text-sm font-semibold text-[#14532d]">
                <CheckCircle2 className="h-5 w-5" />
                <span>{dict.settings.savedSuccess}</span>
              </div>
            )}

            <Button type="submit" size="lg" disabled={saving}>
              {saving ? dict.manual.savingBtn : dict.settings.saveSettingsBtn}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Lock className="h-5 w-5 text-[#14532d]" />
            {dict.settings.securityStatusTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-[#3f3f46]">
          <div className="flex flex-wrap gap-2">
            <Badge variant={supabaseConfigured ? 'default' : 'amber'}>
              Supabase Auth & RLS: {supabaseConfigured ? 'Active' : 'Demo Mode (Env Needed)'}
            </Badge>
            <Badge variant={sarvamConfigured ? 'default' : 'amber'}>
              Sarvam Saaras v4 Server Key: {sarvamConfigured ? 'Configured' : 'SARVAM_API_KEY Needed'}
            </Badge>
          </div>
          <p className="text-xs text-[#52525b]">
            All API keys remain strictly server-side. Every transaction is validated with Zod before
            persistence, and Supabase Row Level Security enforces strict merchant_id = auth.uid()
            isolation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
