'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Info, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  computeAccountingSummary,
  computeCategoryBreakdown,
  computeGstSummary,
  computeMonthlyComparison,
  formatINR,
  transactionsToCsv,
} from '@/lib/accounting';
import type { Dictionary } from '@/lib/i18n';
import type { BookkeepingTransaction, MerchantProfile } from '@/lib/types';

interface ReportsViewProps {
  dict: Dictionary;
  transactions: BookkeepingTransaction[];
  profile: MerchantProfile;
}

export function ReportsView({ dict, transactions, profile }: ReportsViewProps) {
  const monthsAvailable = useMemo(() => {
    const set = new Set(transactions.map((t) => t.transaction_date.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [transactions]);

  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');

  const scopedTransactions = useMemo(() => {
    if (selectedPeriod === 'all') return transactions;
    return transactions.filter((t) => t.transaction_date.startsWith(selectedPeriod));
  }, [transactions, selectedPeriod]);

  const summary = useMemo(
    () => computeAccountingSummary(scopedTransactions, profile.estimated_cogs_pct),
    [scopedTransactions, profile.estimated_cogs_pct]
  );

  const monthlySeries = useMemo(
    () => computeMonthlyComparison(transactions, profile.estimated_cogs_pct, 12),
    [transactions, profile.estimated_cogs_pct]
  );

  const gstSummary = useMemo(
    () => computeGstSummary(scopedTransactions),
    [scopedTransactions]
  );

  const categoryRows = useMemo(
    () => computeCategoryBreakdown(scopedTransactions),
    [scopedTransactions]
  );

  function handleExportCsv() {
    const csv = transactionsToCsv(scopedTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lekha-ai-ledger-${selectedPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e4dfd3] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#18181b]">{dict.reports.title}</h1>
          <p className="text-sm text-[#52525b]">{dict.reports.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectTrigger className="w-44 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              {monthsAvailable.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button onClick={handleExportCsv} disabled={scopedTransactions.length === 0}>
            <Download className="h-4 w-4" />
            {dict.reports.exportCsvBtn}
          </Button>
        </div>
      </div>

      {/* 3 Separated Accounting Buckets */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{dict.reports.salesSummary}</CardDescription>
            <CardTitle className="text-3xl font-bold tabular-nums text-[#14532d]">
              {formatINR(summary.salesTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[#52525b] space-y-1">
            <p>
              Taxable: <span className="font-semibold">{formatINR(summary.salesTaxableTotal)}</span>
            </p>
            <p>
              {summary.salesCount} {dict.common.entries}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{dict.reports.expenseSummary}</CardDescription>
            <CardTitle className="text-3xl font-bold tabular-nums text-[#991b1b]">
              {formatINR(summary.expensesTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[#52525b] space-y-1">
            <p>
              Ex-GST: <span className="font-semibold">{formatINR(summary.expensesTaxableTotal)}</span>
            </p>
            <p>
              {summary.expensesCount} {dict.common.entries}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#fde68a] bg-[#fffdf7]">
          <CardHeader className="pb-2">
            <CardDescription className="text-[#92400e]">
              {dict.reports.inventorySummary}
            </CardDescription>
            <CardTitle className="text-3xl font-bold tabular-nums text-[#92400e]">
              {formatINR(summary.inventoryPurchasesTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[#78350f] space-y-1">
            <p>Tracked as stock outflow (not auto-COGS)</p>
            <p>
              {summary.inventoryCount} {dict.common.entries}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Simplified Profit & Loss Estimate */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{dict.reports.pnlTitle}</CardTitle>
            <CardDescription>Deterministic calculations • Zero LLM arithmetic</CardDescription>
          </div>
          <Badge variant="default">{dict.dashboard.simplifiedEstimateBadge}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="divide-y divide-[#f1efe8] rounded-xl border border-[#e4dfd3] bg-[#faf8f4] px-5">
            <div className="flex items-center justify-between py-3.5">
              <span className="text-sm font-medium text-[#18181b]">
                Revenue (Sales ex-GST)
              </span>
              <span className="text-base font-bold tabular-nums text-[#14532d]">
                {formatINR(summary.salesTaxableTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span className="text-sm text-[#52525b]">
                Configured Estimated COGS{' '}
                {summary.cogsConfigured ? `(${summary.cogsPct}% of sales)` : '(Not configured)'}
              </span>
              <span className="text-base font-semibold tabular-nums text-[#52525b]">
                -{formatINR(summary.estimatedCogs)}
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5 bg-[#ecfdf5]/60 -mx-5 px-5">
              <span className="text-sm font-bold text-[#14532d]">
                {dict.dashboard.grossProfitEstimate}
              </span>
              <span className="text-lg font-bold tabular-nums text-[#14532d]">
                {formatINR(summary.grossProfitEstimate)}
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span className="text-sm text-[#52525b]">
                Operating Expenses (ex-GST)
              </span>
              <span className="text-base font-semibold tabular-nums text-[#991b1b]">
                -{formatINR(summary.expensesTaxableTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between py-4 bg-white -mx-5 px-5 rounded-b-xl">
              <span className="text-base font-bold text-[#18181b]">
                {dict.dashboard.netProfitEstimate}
              </span>
              <span
                className={`text-xl font-bold tabular-nums ${
                  summary.netProfitEstimate >= 0 ? 'text-[#14532d]' : 'text-[#991b1b]'
                }`}
              >
                {formatINR(summary.netProfitEstimate)}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[#e4dfd3] bg-[#f4f1ea] px-4 py-3 text-xs text-[#3f3f46]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#14532d]" />
            <span>{dict.reports.pnlDisclaimer}</span>
          </div>
        </CardContent>
      </Card>

      {/* Monthly Comparison Chart */}
      <Card>
        <CardHeader>
          <CardTitle>{dict.reports.monthlyComparisonTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          {monthlySeries.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#52525b]">
              {dict.dashboard.noTransactionsYet}
            </p>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd3" />
                  <XAxis dataKey="label" tick={{ fill: '#52525b', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#52525b', fontSize: 12 }} />
                  <Tooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                  <Legend />
                  <Bar
                    dataKey="sales"
                    name={dict.reports.salesSummary}
                    fill="#14532d"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="expenses"
                    name={dict.reports.expenseSummary}
                    fill="#b91c1c"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="inventoryPurchases"
                    name={dict.reports.inventorySummary}
                    fill="#b45309"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* GST-Ready Summary */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-[#14532d]" />
              {dict.reports.gstSummaryTitle}
            </CardTitle>
            {profile.gstin && (
              <CardDescription>GSTIN: {profile.gstin}</CardDescription>
            )}
          </div>
          <Badge variant="outline">{gstSummary.gstTaggedCount} GST-tagged entries</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {gstSummary.gstTaggedCount === 0 ? (
            <p className="py-4 text-sm text-[#52525b]">{dict.reports.noGstTagged}</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#e4dfd3] bg-[#faf8f4] p-4">
                  <p className="text-xs text-[#52525b]">{dict.reports.taxableSales}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {formatINR(gstSummary.taxableSales)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e4dfd3] bg-[#faf8f4] p-4">
                  <p className="text-xs text-[#52525b]">{dict.reports.outputGst}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#14532d]">
                    {formatINR(gstSummary.outputGst)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e4dfd3] bg-[#faf8f4] p-4">
                  <p className="text-xs text-[#52525b]">{dict.reports.inputGst}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#92400e]">
                    {formatINR(gstSummary.totalInputGst)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] p-4">
                  <p className="text-xs text-[#14532d]">{dict.reports.netGstPosition}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#14532d]">
                    {formatINR(gstSummary.netGstPosition)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#e4dfd3]">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#faf8f4] text-xs uppercase text-[#52525b]">
                    <tr>
                      <th className="px-4 py-3">{dict.reports.rateSlab}</th>
                      <th className="px-4 py-3 text-right">{dict.reports.taxableSales}</th>
                      <th className="px-4 py-3 text-right">{dict.reports.outputGst}</th>
                      <th className="px-4 py-3 text-right">Taxable Purchases/Exp</th>
                      <th className="px-4 py-3 text-right">{dict.reports.inputGst}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1efe8]">
                    {gstSummary.byRate.map((row) => (
                      <tr key={row.rate}>
                        <td className="px-4 py-3 font-semibold">{row.rate}%</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatINR(row.taxableSales)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#14532d] font-semibold">
                          {formatINR(row.outputGst)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatINR(row.taxableOutflows)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#92400e] font-semibold">
                          {formatINR(row.inputGst)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-[#fde68a] bg-[#fef3c7]/70 px-4 py-3 text-xs text-[#92400e]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{dict.reports.gstDisclaimer}</span>
          </div>
        </CardContent>
      </Card>

      {/* Category Breakdown */}
      {categoryRows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Category Summary</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e4dfd3] text-xs uppercase text-[#52525b]">
                <tr>
                  <th className="py-2.5 pr-4">{dict.manual.category}</th>
                  <th className="py-2.5 pr-4">{dict.manual.entryType}</th>
                  <th className="py-2.5 pr-4 text-right">{dict.common.entries}</th>
                  <th className="py-2.5 text-right">{dict.common.total}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1efe8]">
                {categoryRows.map((row) => (
                  <tr key={`${row.entry_type}-${row.category}`}>
                    <td className="py-2.5 pr-4 font-medium">
                      {dict.categories[row.category] ?? row.category}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge
                        variant={
                          row.entry_type === 'sale'
                            ? 'default'
                            : row.entry_type === 'expense'
                              ? 'destructive'
                              : 'amber'
                        }
                      >
                        {dict.entryTypes[row.entry_type]}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{row.count}</td>
                    <td className="py-2.5 text-right font-bold tabular-nums">
                      {formatINR(row.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
