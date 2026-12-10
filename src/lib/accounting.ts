import type {
  AccountingSummary,
  BookkeepingTransaction,
  CategoryBreakdown,
  GstSummary,
  MonthlyBucket,
  PaymentMode,
  PaymentModeBreakdown,
} from './types';

function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

function fromPaise(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

/**
 * Computes GST breakdown deterministically from an inclusive invoice amount.
 * Never assumes GST unless gstApplicable is explicitly true and gstRate > 0.
 */
export function computeGstBreakdown(
  amount: number,
  gstApplicable: boolean,
  gstRate: number
): { taxable_amount: number; gst_amount: number; gst_rate: number; gst_applicable: boolean } {
  const totalPaise = toPaise(amount);
  if (!gstApplicable || !Number.isFinite(gstRate) || gstRate <= 0) {
    return {
      gst_applicable: false,
      gst_rate: 0,
      taxable_amount: fromPaise(totalPaise),
      gst_amount: 0,
    };
  }

  const normalizedRate = Math.min(28, Math.max(0, Number(gstRate)));
  const taxablePaise = Math.round((totalPaise * 100) / (100 + normalizedRate));
  const gstPaise = totalPaise - taxablePaise;

  return {
    gst_applicable: true,
    gst_rate: normalizedRate,
    taxable_amount: fromPaise(taxablePaise),
    gst_amount: fromPaise(gstPaise),
  };
}

/**
 * Deterministic accounting aggregator.
 * - Separates 'sale' (revenue), 'expense' (operating expense), and 'inventory_purchase' (stock).
 * - Does NOT automatically treat inventory_purchase as COGS.
 * - Distinguishes Gross Profit (simplified estimate) from Net Profit (simplified estimate).
 */
export function computeAccountingSummary(
  transactions: BookkeepingTransaction[],
  estimatedCogsPct: number | null = null
): AccountingSummary {
  let salesPaise = 0;
  let salesTaxablePaise = 0;
  let salesGstPaise = 0;

  let expensesPaise = 0;
  let expensesTaxablePaise = 0;
  let expensesGstPaise = 0;

  let inventoryPaise = 0;
  let inventoryTaxablePaise = 0;
  let inventoryGstPaise = 0;

  let salesCount = 0;
  let expensesCount = 0;
  let inventoryCount = 0;

  for (const tx of transactions) {
    const grossPaise = toPaise(tx.amount);
    const taxablePaise = tx.gst_applicable ? toPaise(tx.taxable_amount) : grossPaise;
    const gstPaise = tx.gst_applicable ? toPaise(tx.gst_amount) : 0;

    if (tx.entry_type === 'sale') {
      salesPaise += grossPaise;
      salesTaxablePaise += taxablePaise;
      salesGstPaise += gstPaise;
      salesCount += 1;
    } else if (tx.entry_type === 'expense') {
      expensesPaise += grossPaise;
      expensesTaxablePaise += taxablePaise;
      expensesGstPaise += gstPaise;
      expensesCount += 1;
    } else if (tx.entry_type === 'inventory_purchase') {
      inventoryPaise += grossPaise;
      inventoryTaxablePaise += taxablePaise;
      inventoryGstPaise += gstPaise;
      inventoryCount += 1;
    }
  }

  const cogsConfigured =
    estimatedCogsPct !== null &&
    Number.isFinite(estimatedCogsPct) &&
    estimatedCogsPct > 0;

  // COGS is NEVER derived from inventory_purchase automatically.
  // Only applied if the merchant explicitly configures an estimated COGS %.
  const estimatedCogsPaise = cogsConfigured
    ? Math.round((salesTaxablePaise * estimatedCogsPct!) / 100)
    : 0;

  // Simplified Gross Profit = Taxable Sales Revenue - Explicit Estimated COGS (if configured)
  const grossProfitPaise = salesTaxablePaise - estimatedCogsPaise;

  // Simplified Net Profit = Simplified Gross Profit - Operating Expenses (ex-GST)
  const netProfitPaise = grossProfitPaise - expensesTaxablePaise;

  // Cash movement reflects actual cash inflows minus operating expenses and stock purchases
  const netCashPaise = salesPaise - expensesPaise - inventoryPaise;

  return {
    salesTotal: fromPaise(salesPaise),
    salesTaxableTotal: fromPaise(salesTaxablePaise),
    salesGstCollected: fromPaise(salesGstPaise),
    expensesTotal: fromPaise(expensesPaise),
    expensesTaxableTotal: fromPaise(expensesTaxablePaise),
    expensesInputGst: fromPaise(expensesGstPaise),
    inventoryPurchasesTotal: fromPaise(inventoryPaise),
    inventoryTaxableTotal: fromPaise(inventoryTaxablePaise),
    inventoryInputGst: fromPaise(inventoryGstPaise),
    estimatedCogs: fromPaise(estimatedCogsPaise),
    cogsConfigured,
    cogsPct: cogsConfigured ? estimatedCogsPct : null,
    grossProfitEstimate: fromPaise(grossProfitPaise),
    netProfitEstimate: fromPaise(netProfitPaise),
    netCashMovement: fromPaise(netCashPaise),
    transactionCount: transactions.length,
    salesCount,
    expensesCount,
    inventoryCount,
  };
}

export function computeMonthlyComparison(
  transactions: BookkeepingTransaction[],
  estimatedCogsPct: number | null = null,
  monthsCount = 6
): MonthlyBucket[] {
  const byMonth = new Map<string, BookkeepingTransaction[]>();

  for (const tx of transactions) {
    const monthKey = tx.transaction_date.slice(0, 7);
    const list = byMonth.get(monthKey) ?? [];
    list.push(tx);
    byMonth.set(monthKey, list);
  }

  const sortedMonths = Array.from(byMonth.keys()).sort();
  const sliced = sortedMonths.slice(-monthsCount);

  return sliced.map((monthKey) => {
    const monthTxs = byMonth.get(monthKey) ?? [];
    const summary = computeAccountingSummary(monthTxs, estimatedCogsPct);
    const [year, month] = monthKey.split('-').map(Number);
    const dateObj = new Date(Date.UTC(year, (month || 1) - 1, 1));
    const label = dateObj.toLocaleDateString('en-IN', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });

    return {
      month: monthKey,
      label,
      sales: summary.salesTaxableTotal,
      expenses: summary.expensesTaxableTotal,
      inventoryPurchases: summary.inventoryPurchasesTotal,
      grossProfitEstimate: summary.grossProfitEstimate,
      netProfitEstimate: summary.netProfitEstimate,
    };
  });
}

export function computeCategoryBreakdown(
  transactions: BookkeepingTransaction[]
): CategoryBreakdown[] {
  const map = new Map<string, { entry_type: BookkeepingTransaction['entry_type']; paise: number; count: number }>();

  for (const tx of transactions) {
    const key = `${tx.entry_type}::${tx.category}`;
    const current = map.get(key) ?? { entry_type: tx.entry_type, paise: 0, count: 0 };
    current.paise += toPaise(tx.amount);
    current.count += 1;
    map.set(key, current);
  }

  return Array.from(map.entries())
    .map(([key, val]) => ({
      category: key.split('::')[1] ?? 'Other',
      entry_type: val.entry_type,
      total: fromPaise(val.paise),
      count: val.count,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computePaymentModeBreakdown(
  transactions: BookkeepingTransaction[]
): PaymentModeBreakdown[] {
  const map = new Map<PaymentMode, { paise: number; count: number }>();

  for (const tx of transactions) {
    const current = map.get(tx.payment_mode) ?? { paise: 0, count: 0 };
    current.paise += toPaise(tx.amount);
    current.count += 1;
    map.set(tx.payment_mode, current);
  }

  return Array.from(map.entries())
    .map(([payment_mode, val]) => ({
      payment_mode,
      total: fromPaise(val.paise),
      count: val.count,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeGstSummary(transactions: BookkeepingTransaction[]): GstSummary {
  let outputGstPaise = 0;
  let inputExpensesPaise = 0;
  let inputInventoryPaise = 0;
  let taxableSalesPaise = 0;
  let taxableOutflowsPaise = 0;
  let gstTaggedCount = 0;

  const rateMap = new Map<
    number,
    {
      taxableSalesPaise: number;
      outputGstPaise: number;
      taxableOutflowsPaise: number;
      inputGstPaise: number;
    }
  >();

  for (const tx of transactions) {
    if (!tx.gst_applicable) continue;
    gstTaggedCount += 1;

    const rate = Number(tx.gst_rate || 0);
    const taxablePaise = toPaise(tx.taxable_amount);
    const gstPaise = toPaise(tx.gst_amount);

    const bucket = rateMap.get(rate) ?? {
      taxableSalesPaise: 0,
      outputGstPaise: 0,
      taxableOutflowsPaise: 0,
      inputGstPaise: 0,
    };

    if (tx.entry_type === 'sale') {
      outputGstPaise += gstPaise;
      taxableSalesPaise += taxablePaise;
      bucket.taxableSalesPaise += taxablePaise;
      bucket.outputGstPaise += gstPaise;
    } else if (tx.entry_type === 'expense') {
      inputExpensesPaise += gstPaise;
      taxableOutflowsPaise += taxablePaise;
      bucket.taxableOutflowsPaise += taxablePaise;
      bucket.inputGstPaise += gstPaise;
    } else if (tx.entry_type === 'inventory_purchase') {
      inputInventoryPaise += gstPaise;
      taxableOutflowsPaise += taxablePaise;
      bucket.taxableOutflowsPaise += taxablePaise;
      bucket.inputGstPaise += gstPaise;
    }

    rateMap.set(rate, bucket);
  }

  const totalInputPaise = inputExpensesPaise + inputInventoryPaise;

  return {
    outputGst: fromPaise(outputGstPaise),
    inputGstExpenses: fromPaise(inputExpensesPaise),
    inputGstInventory: fromPaise(inputInventoryPaise),
    totalInputGst: fromPaise(totalInputPaise),
    netGstPosition: fromPaise(outputGstPaise - totalInputPaise),
    taxableSales: fromPaise(taxableSalesPaise),
    taxablePurchasesAndExpenses: fromPaise(taxableOutflowsPaise),
    gstTaggedCount,
    byRate: Array.from(rateMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([rate, b]) => ({
        rate,
        taxableSales: fromPaise(b.taxableSalesPaise),
        outputGst: fromPaise(b.outputGstPaise),
        taxableOutflows: fromPaise(b.taxableOutflowsPaise),
        inputGst: fromPaise(b.inputGstPaise),
      })),
  };
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function transactionsToCsv(transactions: BookkeepingTransaction[]): string {
  const headers = [
    'Date',
    'Entry Type',
    'Category',
    'Description',
    'Payment Mode',
    'Total Amount (INR)',
    'GST Applicable',
    'GST Rate (%)',
    'Taxable Amount (INR)',
    'GST Amount (INR)',
    'Source',
  ];

  const escapeCsv = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) =>
    [
      tx.transaction_date,
      tx.entry_type,
      tx.category,
      tx.description,
      tx.payment_mode,
      tx.amount.toFixed(2),
      tx.gst_applicable ? 'Yes' : 'No',
      tx.gst_rate.toFixed(2),
      tx.taxable_amount.toFixed(2),
      tx.gst_amount.toFixed(2),
      tx.source,
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}
