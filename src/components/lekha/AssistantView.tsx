'use client';

import React, { useState } from 'react';
import { MessageSquareText, Send, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatINR } from '@/lib/accounting';
import type { AssistantResponse } from '@/lib/assistant';
import type { Dictionary } from '@/lib/i18n';
import type { BookkeepingTransaction, MerchantProfile } from '@/lib/types';

interface AssistantViewProps {
  dict: Dictionary;
  transactions: BookkeepingTransaction[];
  profile: MerchantProfile;
  isDemoMode: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  metrics?: AssistantResponse['metrics'];
  citedTransactions?: BookkeepingTransaction[];
}

export function AssistantView({
  dict,
  transactions,
  profile,
  isDemoMode,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: dict.assistant.welcomeMessage,
    },
  ]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);

  async function askQuestion(rawQ: string) {
    const q = rawQ.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          ...(isDemoMode
            ? { demoTransactions: transactions, demoProfile: profile }
            : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant request failed');
      }

      const reply = data as AssistantResponse;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.answer,
          metrics: reply.metrics,
          citedTransactions: reply.citedTransactions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `${dict.common.errorPrefix}: ${err instanceof Error ? err.message : 'Unable to answer'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <MessageSquareText className="h-6 w-6 text-[#14532d]" />
              <div>
                <CardTitle className="text-2xl">{dict.assistant.title}</CardTitle>
                <CardDescription className="text-base">{dict.assistant.subtitle}</CardDescription>
              </div>
            </div>
            <Badge variant="default">
              <ShieldCheck className="h-3.5 w-3.5" />
              {dict.assistant.groundingBadge}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Quick Suggestions */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#52525b]">
              {dict.assistant.suggestedLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              {dict.assistant.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => askQuestion(s)}
                  className="rounded-xl border border-[#d6d0c2] bg-[#faf8f4] px-3 py-1.5 text-xs font-medium text-[#18181b] hover:bg-[#ecfdf5] hover:border-[#bbf7d0] cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation History */}
          <div className="max-h-[460px] space-y-4 overflow-y-auto rounded-2xl border border-[#e4dfd3] bg-[#faf8f4] p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#14532d] text-white'
                      : 'border border-[#e4dfd3] bg-white text-[#18181b]'
                  }`}
                >
                  <p>{msg.text}</p>

                  {msg.metrics && msg.metrics.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {msg.metrics.map((m) => (
                        <div
                          key={m.label}
                          className="rounded-lg border border-[#e4dfd3] bg-[#faf8f4] px-2.5 py-1.5"
                        >
                          <p className="text-[11px] text-[#52525b]">{m.label}</p>
                          <p className="text-xs font-bold tabular-nums text-[#14532d]">{m.value}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.citedTransactions && msg.citedTransactions.length > 0 && (
                    <div className="mt-3 space-y-1 border-t border-[#f1efe8] pt-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#52525b]">
                        Recorded Entries Referenced:
                      </p>
                      {msg.citedTransactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-3 text-xs text-[#3f3f46]"
                        >
                          <span className="truncate">
                            {tx.transaction_date} • {tx.category} ({tx.payment_mode.toUpperCase()})
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums">
                            {formatINR(tx.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(question);
            }}
            className="flex gap-3"
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={dict.assistant.placeholder}
            />
            <Button type="submit" size="lg" disabled={loading || !question.trim()}>
              <Send className="h-4 w-4" />
              {dict.assistant.askBtn}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
