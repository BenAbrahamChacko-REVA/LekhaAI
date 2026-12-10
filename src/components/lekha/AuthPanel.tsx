'use client';

import React, { useState } from 'react';
import { BookOpenCheck, ShieldCheck, Sparkles } from 'lucide-react';
import { LanguageSelector } from './LanguageSelector';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Dictionary } from '@/lib/i18n';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { LanguageCode } from '@/lib/types';

interface AuthPanelProps {
  dict: Dictionary;
  lang: LanguageCode;
  onLangChange: (lang: LanguageCode) => void;
  supabaseConfigured: boolean;
  sarvamConfigured: boolean;
  onEnterDemoMode: () => void;
  onAuthSuccess: () => void;
}

export function AuthPanel({
  dict,
  lang,
  onLangChange,
  supabaseConfigured,
  sarvamConfigured,
  onEnterDemoMode,
  onAuthSuccess,
}: AuthPanelProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabaseConfigured) return;

    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === 'signin') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        onAuthSuccess();
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              business_name: businessName.trim() || 'My Kirana Store',
              owner_name: ownerName.trim(),
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          onAuthSuccess();
        } else {
          setInfoMessage('Account created! Please check your email to confirm, then sign in.');
          setMode('signin');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf8f4] flex flex-col">
      <header className="border-b border-[#e4dfd3] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532d] text-white">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-[#14532d]">
                {dict.appName}
              </span>
              <p className="text-xs text-[#52525b] hidden sm:block">{dict.appTagline}</p>
            </div>
          </div>
          <LanguageSelector value={lang} onChange={onLangChange} label={dict.languageLabel} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-6 py-10">
        <div className="grid w-full gap-8 lg:grid-cols-2 lg:items-start">
          <div className="space-y-5">
            <Badge variant="default" className="px-3 py-1 text-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              7 Indian Languages • Voice + Manual Ledger
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-[#18181b] sm:text-4xl">
              {dict.appName}: {dict.appTagline}
            </h1>
            <p className="text-base leading-relaxed text-[#52525b]">
              Built for kirana stores, vegetable vendors, tailors, and micro-merchants. Record daily
              sales, operating expenses, and wholesale stock purchases separately — with clear profit
              estimates and optional GST summaries.
            </p>

            <div className="rounded-2xl border border-[#e4dfd3] bg-white p-5 space-y-3">
              <p className="text-sm font-semibold text-[#18181b]">Integration & Credential Status</p>
              <div className="flex flex-wrap gap-2">
                <Badge variant={supabaseConfigured ? 'default' : 'amber'}>
                  Supabase PostgreSQL & Auth:{' '}
                  {supabaseConfigured ? 'Configured' : 'Needs NEXT_PUBLIC_SUPABASE_*'}
                </Badge>
                <Badge variant={sarvamConfigured ? 'default' : 'amber'}>
                  Sarvam Saaras v4 Voice:{' '}
                  {sarvamConfigured ? 'Configured' : 'Needs SARVAM_API_KEY'}
                </Badge>
              </div>
              {!supabaseConfigured && (
                <p className="text-xs text-[#52525b]">
                  Copy <code className="rounded bg-[#f4f1ea] px-1.5 py-0.5">.env.example</code> to{' '}
                  <code className="rounded bg-[#f4f1ea] px-1.5 py-0.5">.env.local</code> and run{' '}
                  <code className="rounded bg-[#f4f1ea] px-1.5 py-0.5">
                    supabase/migrations/001_init.sql
                  </code>{' '}
                  to enable multi-merchant database persistence.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {supabaseConfigured ? (
              <Card>
                <CardHeader>
                  <CardTitle>
                    {mode === 'signin' ? dict.auth.signInTitle : dict.auth.signUpTitle}
                  </CardTitle>
                  <CardDescription>{dict.auth.signInSubtitle}</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {mode === 'signup' && (
                      <>
                        <div className="space-y-1.5">
                          <Label htmlFor="businessName">{dict.auth.businessName}</Label>
                          <Input
                            id="businessName"
                            required
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder="Sri Lakshmi Kirana Store"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="ownerName">{dict.auth.ownerName}</Label>
                          <Input
                            id="ownerName"
                            value={ownerName}
                            onChange={(e) => setOwnerName(e.target.value)}
                            placeholder="Ramesh Gowda"
                          />
                        </div>
                      </>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="email">{dict.auth.email}</Label>
                      <Input
                        id="email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="shop@example.com"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="password">{dict.auth.password}</Label>
                      <Input
                        id="password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                      />
                    </div>

                    {error && (
                      <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]">
                        {error}
                      </div>
                    )}
                    {infoMessage && (
                      <div className="rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] px-4 py-3 text-sm text-[#14532d]">
                        {infoMessage}
                      </div>
                    )}

                    <Button type="submit" size="lg" className="w-full" disabled={loading}>
                      {loading
                        ? dict.common.loading
                        : mode === 'signin'
                          ? dict.auth.signInBtn
                          : dict.auth.signUpBtn}
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setMode(mode === 'signin' ? 'signup' : 'signin');
                      }}
                      className="w-full text-center text-sm font-medium text-[#14532d] hover:underline cursor-pointer"
                    >
                      {mode === 'signin' ? dict.auth.switchToSignUp : dict.auth.switchToSignIn}
                    </button>
                  </form>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-[#fde68a] bg-white">
                <CardHeader>
                  <div className="flex items-center gap-2 text-[#92400e]">
                    <Sparkles className="h-5 w-5" />
                    <CardTitle>{dict.auth.demoBannerTitle}</CardTitle>
                  </div>
                  <CardDescription className="text-[#52525b]">
                    {dict.auth.demoBannerDesc}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button size="lg" className="w-full" onClick={onEnterDemoMode}>
                    {dict.auth.enterDemoBtn}
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
