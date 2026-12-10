'use client';

import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Info,
  Mic,
  Package,
  PlusCircle,
  TrendingUp,
} from 'lucide-react';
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
  computeAccountingSummary,
  computeMonthlyComparison,
  formatINR,
  getTodayISO,
} from '@/lib/accounting';
import type { Dictionary } from '@/lib/i18n';
import type { BookkeepingTransaction, MerchantProfile } from '@/lib/types';

interface DashboardViewProps {
  dict: Dictionary;
  transactions: BookkeepingTransaction[];
  profile: MerchantProfile;
  onNavigate: (tab: 'voice' | 'manual' | 'transactions' | 'reports') => void;
  onLoadSampleData?: () => void;
  loadingSample?: boolean;
}

export function DashboardView({
  dict,
  transactions,
  profile,
  onNavigate,
  onLoadSampleData,
  loadingSample,
}: DashboardViewProps) {
  const todayISO = getTodayISO();
  const currentMonth = todayISO.slice(0, 7);

  const todayTxs = transactions.filter((t) => t.transaction_date === todayISO);
  const monthTxs = transactions.filter((t) => t.transaction_date.startsWith(currentMonth));

  const todaySummary = computeAccountingSummary(todayTxs, profile.estimated_cogs_pct);
  const monthSummary = computeAccountingSummary(monthTxs, profile.estimated_cogs_pct);
  const monthlySeries = computeMonthlyComparison(transactions, profile.estimated_cogs_pct, 6);
  const recentTxs = transactions.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Top Action Bar for Rural Shopkeeper Speed */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e4dfd3] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#52525b]">{dict.dashboard.todayOverview}</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181b]">
            {profile.business_name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {transactions.length === 0 && onLoadSampleData && (
            <Button variant="outline" onClick={onLoadSampleData} disabled={loadingSample}>
              {loadingSample ? dict.common.loading : dict.auth.loadSampleBtn}
            </Button>
          )}
          <Button size="lg" onClick={() => onNavigate('voice')}>
            <Mic className="h-5 w-5" />
            {dict.dashboard.quickVoiceBtn}
          </Button>
          <Button size="lg" variant="outline" onClick={() => onNavigate('manual')}>
            <PlusCircle className="h-5 w-5 text-[#14532d]" />
            {dict.dashboard.quickManualBtn}
          </Button>
        </div>
      </div>

      {/* Today's 4 Key Metric Cards (Revenue, Operating Expenses, Inventory Purchases, Simplified Profit) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="font-medium">{dict.dashboard.todaySales}</CardDescription>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ecfdf5] text-[#14532d]">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <CardTitle className="text-3xl font-bold tabular-nums text-[#14532d]">
              {formatINR(todaySummary.salesTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[#52525b]">
              {todaySummary.salesCount} {dict.common.entries}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="font-medium">
                {dict.dashboard.todayExpenses}
              </CardDescription>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef2f2] text-[#991b1b]">
                <ArrowDownRight className="h-4 w-4" />
              </span>
            </div>
            <CardTitle className="text-3xl font-bold tabular-nums text-[#991b1b]">
              {formatINR(todaySummary.expensesTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[#52525b]">
              {todaySummary.expensesCount} {dict.common.entries}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="font-medium">
                {dict.dashboard.todayInventory}
              </CardDescription>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#92400e]">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <CardTitle className="text-3xl font-bold tabular-nums text-[#92400e]">
              {formatINR(todaySummary.inventoryPurchasesTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[#52525b]">
              {todaySummary.inventoryCount} {dict.common.entries} • Excluded from COGS
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#bbf7d0] bg-[#f7fcf9]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardDescription className="font-medium text-[#14532d]">
                {dict.dashboard.todayProfitEstimate}
              </CardDescription>
              <Badge variant="default">{dict.dashboard.simplifiedEstimateBadge}</Badge>
            </div>
            <CardTitle className="text-3xl font-bold tabular-nums text-[#14532d]">
              {formatINR(todaySummary.netProfitEstimate)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[#3f3f46]">
              Gross Est: <span className="font-semibold tabular-nums">{formatINR(todaySummary.grossProfitEstimate)}</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Accounting Separation Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#e4dfd3] bg-[#f4f1ea] px-4 py-3 text-xs text-[#3f3f46]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#14532d]" />
        <span>{dict.dashboard.inventoryExcludedNote}</span>
      </div>

      {/* Monthly Performance + Profit Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>{dict.dashboard.monthlyPerformance}</CardTitle>
              <CardDescription>
                {dict.entryTypes.sale} vs {dict.entryTypes.expense} vs{' '}
                {dict.entryTypes.inventory_purchase}
              </CardDescription>
            </div>
            <TrendingUp className="h-5 w-5 text-[#14532d]" />
          </CardHeader>
          <CardContent>
            {monthlySeries.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-[#52525b]">
                {dict.dashboard.noTransactionsYet}
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd3" />
                    <XAxis dataKey="label" tick={{ fill: '#52525b', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#52525b', fontSize: 12 }} />
                    <Tooltip
                      formatter={(value) => formatINR(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e4dfd3',
                        backgroundColor: '#ffffff',
                      }}
                    />
                    <Legend />
                    <Bar
                      dataKey="sales"
                      name={dict.entryTypes.sale}
                      fill="#14532d"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="expenses"
                      name={dict.entryTypes.expense}
                      fill="#b91c1c"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="inventoryPurchases"
                      name={dict.entryTypes.inventory_purchase}
                      fill="#b45309"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* This Month Summary Card */}
        <Card>
          <CardHeader>
            <CardTitle>{currentMonth}</CardTitle>
            <CardDescription>{dict.dashboard.simplifiedEstimateBadge}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#f1efe8] pb-3">
              <span className="text-sm text-[#52525b]">{dict.dashboard.monthSales}</span>
              <span className="text-base font-bold tabular-nums text-[#14532d]">
                {formatINR(monthSummary.salesTaxableTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#f1efe8] pb-3">
              <span className="text-sm text-[#52525b]">{dict.dashboard.grossProfitEstimate}</span>
              <span className="text-base font-bold tabular-nums text-[#14532d]">
                {formatINR(monthSummary.grossProfitEstimate)}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#f1efe8] pb-3">
              <span className="text-sm text-[#52525b]">{dict.dashboard.monthExpenses}</span>
              <span className="text-base font-bold tabular-nums text-[#991b1b]">
                -{formatINR(monthSummary.expensesTaxableTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#f1efe8] pb-3">
              <span className="text-sm font-semibold text-[#18181b]">
                {dict.dashboard.netProfitEstimate}
              </span>
              <span className="text-lg font-bold tabular-nums text-[#14532d]">
                {formatINR(monthSummary.netProfitEstimate)}
              </span>
            </div>
            <div className="rounded-xl bg-[#fef3c7]/70 p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#92400e]">
                  {dict.dashboard.monthInventory}
                </span>
                <span className="text-sm font-bold tabular-nums text-[#92400e]">
                  {formatINR(monthSummary.inventoryPurchasesTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#52525b]">{dict.dashboard.netCashMovement}</span>
                <span className="text-xs font-semibold tabular-nums text-[#18181b]">
                  {formatINR(monthSummary.netCashMovement)}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => onNavigate('reports')}
            >
              {dict.nav.reports}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{dict.dashboard.recentTransactions}</CardTitle>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('transactions')}>
            {dict.dashboard.viewAll}
          </Button>
        </CardHeader>
        <CardContent>
          {recentTxs.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#52525b]">
              {dict.dashboard.noTransactionsYet}
            </p>
          ) : (
            <div className="divide-y divide-[#f1efe8]">
              {recentTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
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
                      <span className="text-sm font-semibold text-[#18181b]">
                        {dict.categories[tx.category] ?? tx.category}
                      </span>
                      <Badge variant="outline">{dict.paymentModes[tx.payment_mode]}</Badge>
                      {tx.source === 'voice' && (
                        <Badge variant="secondary">
                          <Mic className="h-3 w-3" /> {dict.transactions.sourceVoice}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-[#52525b]">
                      {tx.description || '—'} • <span className="text-xs">{tx.transaction_date}</span>
                    </p>
                  </div>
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
                        GST {tx.gst_rate}% ({formatINR(tx.gst_amount)})
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
