'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, Edit3, Mic, Search, Trash2 } from 'lucide-react';
import { TransactionFormFields } from './TransactionFormFields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { computeAccountingSummary, formatINR } from '@/lib/accounting';
import type { Dictionary } from '@/lib/i18n';
import type { BookkeepingTransaction, TransactionDraft } from '@/lib/types';
import { ENTRY_TYPES, PAYMENT_MODES } from '@/lib/validation';

interface TransactionsViewProps {
  dict: Dictionary;
  transactions: BookkeepingTransaction[];
  onUpdateTransaction: (id: string, draft: TransactionDraft) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
}

export function TransactionsView({
  dict,
  transactions,
  onUpdateTransaction,
  onDeleteTransaction,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [editingTx, setEditingTx] = useState<BookkeepingTransaction | null>(null);
  const [editDraft, setEditDraft] = useState<TransactionDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.entry_type !== typeFilter) return false;
      if (paymentFilter !== 'all' && tx.payment_mode !== paymentFilter) return false;
      if (fromDate && tx.transaction_date < fromDate) return false;
      if (toDate && tx.transaction_date > toDate) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.transcript ?? ''} ${tx.payment_mode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, typeFilter, paymentFilter, fromDate, toDate]);

  // Group by transaction_date (Daily Transaction History)
  const groupedByDay = useMemo(() => {
    const map = new Map<string, BookkeepingTransaction[]>();
    for (const tx of filtered) {
      const list = map.get(tx.transaction_date) ?? [];
      list.push(tx);
      map.set(tx.transaction_date, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => (a < b ? 1 : -1));
  }, [filtered]);

  function openEdit(tx: BookkeepingTransaction) {
    setError(null);
    setEditingTx(tx);
    setEditDraft({
      entry_type: tx.entry_type,
      amount: tx.amount,
      category: tx.category,
      payment_mode: tx.payment_mode,
      transaction_date: tx.transaction_date,
      description: tx.description,
      source: tx.source,
      spoken_language: tx.spoken_language ?? null,
      transcript: tx.transcript ?? null,
      gst_applicable: tx.gst_applicable,
      gst_rate: tx.gst_rate,
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTx || !editDraft) return;
    setSaving(true);
    setError(null);
    try {
      await onUpdateTransaction(editingTx.id, editDraft);
      setEditingTx(null);
      setEditDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm(dict.transactions.confirmDelete)) return;
    setDeletingId(id);
    try {
      await onDeleteTransaction(id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{dict.transactions.title}</CardTitle>
          <CardDescription className="text-base">{dict.transactions.subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search & Filters */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div className="relative xl:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#71717a]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={dict.transactions.searchPlaceholder}
                className="pl-11"
              />
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder={dict.transactions.filterType} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{dict.transactions.allTypes}</SelectItem>
                {ENTRY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {dict.entryTypes[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger>
                <SelectValue placeholder={dict.transactions.filterPayment} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{dict.transactions.allPayments}</SelectItem>
                {PAYMENT_MODES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {dict.paymentModes[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Input
                type="date"
                aria-label={dict.transactions.fromDate}
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                title={dict.transactions.fromDate}
              />
              <Input
                type="date"
                aria-label={dict.transactions.toDate}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                title={dict.transactions.toDate}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-sm text-[#52525b]">
            <span>
              {dict.transactions.dailyHistory}: <strong className="text-[#18181b]">{filtered.length}</strong>{' '}
              {dict.common.entries}
            </span>
            {(search || typeFilter !== 'all' || paymentFilter !== 'all' || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTypeFilter('all');
                  setPaymentFilter('all');
                  setFromDate('');
                  setToDate('');
                }}
                className="font-semibold text-[#14532d] hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Daily Grouped Ledger */}
      {groupedByDay.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-base text-[#52525b]">
            {dict.transactions.noResults}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map(([date, dayTxs]) => {
            const daySummary = computeAccountingSummary(dayTxs);
            return (
              <Card key={date}>
                <CardHeader className="border-b border-[#f1efe8] bg-[#faf8f4]/70 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-[#14532d]" />
                      <span className="font-bold text-[#18181b]">{date}</span>
                      <Badge variant="outline">
                        {dayTxs.length} {dict.common.entries}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
                      <span className="text-[#14532d]">
                        {dict.entryTypes.sale}: {formatINR(daySummary.salesTotal)}
                      </span>
                      <span className="text-[#991b1b]">
                        {dict.entryTypes.expense}: {formatINR(daySummary.expensesTotal)}
                      </span>
                      {daySummary.inventoryPurchasesTotal > 0 && (
                        <span className="text-[#92400e]">
                          {dict.entryTypes.inventory_purchase}:{' '}
                          {formatINR(daySummary.inventoryPurchasesTotal)}
                        </span>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="divide-y divide-[#f1efe8] p-0">
                  {dayTxs.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              tx.entry_type === 'sale'
                                ? 'default'
                                : tx.entry_type === 'expense'
                                  ? 'destructive'
                                  : 'amber'
                            }
                          >
                            {dict.entryTypes[tx.entry_type]}
                          </Badge>
                          <span className="font-semibold text-[#18181b]">
                            {dict.categories[tx.category] ?? tx.category}
                          </span>
                          <Badge variant="outline">{dict.paymentModes[tx.payment_mode]}</Badge>
                          <Badge variant="secondary">
                            {tx.source === 'voice' && <Mic className="h-3 w-3" />}
                            {tx.source === 'voice'
                              ? dict.transactions.sourceVoice
                              : tx.source === 'seed'
                                ? dict.transactions.sourceSeed
                                : dict.transactions.sourceManual}
                          </Badge>
                        </div>
                        <p className="text-sm text-[#52525b]">{tx.description || '—'}</p>
                        {tx.transcript && (
                          <p className="text-xs italic text-[#71717a]">“{tx.transcript}”</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <p
                            className={`text-lg font-bold tabular-nums ${
                              tx.entry_type === 'sale'
                                ? 'text-[#14532d]'
                                : tx.entry_type === 'expense'
                                  ? 'text-[#991b1b]'
                                  : 'text-[#92400e]'
                            }`}
                          >
                            {tx.entry_type === 'sale' ? '+' : '-'}
                            {formatINR(tx.amount)}
                          </p>
                          {tx.gst_applicable && (
                            <p className="text-xs text-[#52525b] tabular-nums">
                              Taxable {formatINR(tx.taxable_amount)} + GST {tx.gst_rate}% (
                              {formatINR(tx.gst_amount)})
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEdit(tx)}
                            aria-label={dict.transactions.editBtn}
                          >
                            <Edit3 className="h-4 w-4" />
                            <span className="hidden md:inline">{dict.transactions.editBtn}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={deletingId === tx.id}
                            onClick={() => handleDelete(tx.id)}
                            className="text-[#991b1b] hover:bg-[#fef2f2] hover:text-[#991b1b]"
                            aria-label={dict.transactions.deleteBtn}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Transaction Modal */}
      <Dialog
        open={Boolean(editingTx)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingTx(null);
            setEditDraft(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dict.transactions.editBtn}</DialogTitle>
            <DialogDescription>{editingTx?.transaction_date}</DialogDescription>
          </DialogHeader>
          {editDraft && (
            <form onSubmit={handleSaveEdit} className="space-y-5">
              <TransactionFormFields value={editDraft} onChange={setEditDraft} dict={dict} />
              {error && (
                <p className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingTx(null);
                    setEditDraft(null);
                  }}
                >
                  {dict.transactions.cancelBtn}
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? dict.manual.savingBtn : dict.transactions.saveChangesBtn}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
