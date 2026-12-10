import {
  computeAccountingSummary,
  computeCategoryBreakdown,
  computeGstSummary,
  computePaymentModeBreakdown,
  formatINR,
  getTodayISO,
} from './accounting';
import type { BookkeepingTransaction, MerchantProfile } from './types';

export interface AssistantResponse {
  answer: string;
  citedTransactions: BookkeepingTransaction[];
  metrics: Array<{ label: string; value: string }>;
}

function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getCurrentMonthPrefix(): string {
  return getTodayISO().slice(0, 7);
}

function getPreviousMonthPrefix(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * 100% deterministic conversational bookkeeper.
 * Computes every single figure directly from the merchant's recorded rows.
 * Never hallucinates or invents financial figures.
 */
export function answerBookkeeperQuestion(
  rawQuestion: string,
  transactions: BookkeepingTransaction[],
  profile: MerchantProfile
): AssistantResponse {
  const q = rawQuestion.toLowerCase().trim();
  const today = getTodayISO();
  const yesterday = getYesterdayISO();
  const thisMonth = getCurrentMonthPrefix();
  const lastMonth = getPreviousMonthPrefix();

  let scopeLabel = 'All Recorded History';
  let scoped = transactions;

  if (/\btoday(?:'?s)?\b|ಇಂದು|आज|ഇന്ന്|இன்று|ఈ రోజు/.test(q)) {
    scopeLabel = `Today (${today})`;
    scoped = transactions.filter((t) => t.transaction_date === today);
  } else if (/\byesterday(?:'?s)?\b|ನಿನ್ನೆ|कल|ഇന്നലെ|நேற்று|నిన్న/.test(q)) {
    scopeLabel = `Yesterday (${yesterday})`;
    scoped = transactions.filter((t) => t.transaction_date === yesterday);
  } else if (/\blast month\b|previous month|ಕಳೆದ ತಿಂಗಳು|पिछले महीने/.test(q)) {
    scopeLabel = `Last Month (${lastMonth})`;
    scoped = transactions.filter((t) => t.transaction_date.startsWith(lastMonth));
  } else if (/\bthis month\b|\bmonth\b|ಈ ತಿಂಗಳು|इस महीने|ഈ മാസം|இந்த மாத|ఈ నెల|या महिन्या/.test(q)) {
    scopeLabel = `This Month (${thisMonth})`;
    scoped = transactions.filter((t) => t.transaction_date.startsWith(thisMonth));
  }

  if (scoped.length === 0) {
    return {
      answer: `I found 0 recorded transactions for ${scopeLabel}. No figures are available for this period yet.`,
      citedTransactions: [],
      metrics: [{ label: 'Matching Entries', value: '0' }],
    };
  }

  const summary = computeAccountingSummary(scoped, profile.estimated_cogs_pct);

  // GST intent
  if (/\bgst\b|tax|ತೆರಿಗೆ|कर|നികുതി|வரி|పన్ను/.test(q)) {
    const gst = computeGstSummary(scoped);
    if (gst.gstTaggedCount === 0) {
      return {
        answer: `For ${scopeLabel}, none of the ${scoped.length} recorded transactions have GST enabled. Output GST is ₹0 and Input GST is ₹0. (GST is only calculated on entries where GST is explicitly turned on.)`,
        citedTransactions: scoped.slice(0, 5),
        metrics: [
          { label: 'GST-Tagged Entries', value: '0' },
          { label: 'Output GST', value: formatINR(0) },
          { label: 'Input GST', value: formatINR(0) },
        ],
      };
    }

    return {
      answer: `GST Summary for ${scopeLabel} (${gst.gstTaggedCount} GST-tagged entries): Taxable sales total ${formatINR(gst.taxableSales)}, Output GST on sales is ${formatINR(gst.outputGst)}, and Input GST on expenses/stock is ${formatINR(gst.totalInputGst)} (net difference: ${formatINR(gst.netGstPosition)}). Note: This is a bookkeeping reference summary only, not a GST filing return.`,
      citedTransactions: scoped.filter((t) => t.gst_applicable).slice(0, 5),
      metrics: [
        { label: 'Taxable Sales', value: formatINR(gst.taxableSales) },
        { label: 'Output GST', value: formatINR(gst.outputGst) },
        { label: 'Input GST', value: formatINR(gst.totalInputGst) },
        { label: 'Net GST Difference', value: formatINR(gst.netGstPosition) },
      ],
    };
  }

  // Payment mode breakdown intent
  if (/\bupi\b|\bcash\b|\bcard\b|\bbank\b|\bcredit\b|\budhar\b|payment|ಯುಪಿಐ|ನಗದು|नकद|यूपीआई|ഉപയോ|ரொக்கம்|నగదు/.test(q)) {
    const modes = computePaymentModeBreakdown(scoped);
    const salesModes = computePaymentModeBreakdown(scoped.filter((t) => t.entry_type === 'sale'));
    const modeLines = modes
      .map((m) => `${m.payment_mode.toUpperCase()}: ${formatINR(m.total)} (${m.count} entries)`)
      .join('; ');
    const salesLines = salesModes
      .map((m) => `${m.payment_mode.toUpperCase()}: ${formatINR(m.total)}`)
      .join(', ');

    return {
      answer: `Payment Mode Breakdown for ${scopeLabel}: Across all entries — ${modeLines}. For sales specifically — ${salesLines || 'no sales recorded'}.`,
      citedTransactions: scoped.slice(0, 5),
      metrics: modes.map((m) => ({
        label: m.payment_mode.toUpperCase(),
        value: `${formatINR(m.total)} (${m.count})`,
      })),
    };
  }

  // Top category / expense breakdown intent
  if (/\btop\b|\bhighest\b|\bcategory\b|\bcategories\b|expense|ಖರ್ಚು|खर्च|ചെലവ്|செலவு|ఖర్చు/.test(q)) {
    const expOnly = scoped.filter((t) => t.entry_type === 'expense');
    const breakdown = computeCategoryBreakdown(expOnly);
    const top = breakdown[0];

    if (!top) {
      return {
        answer: `For ${scopeLabel}, there are 0 operating expense entries recorded. Sales total ${formatINR(summary.salesTotal)} and Inventory Purchases total ${formatINR(summary.inventoryPurchasesTotal)}.`,
        citedTransactions: scoped.slice(0, 5),
        metrics: [
          { label: 'Operating Expenses', value: formatINR(0) },
          { label: 'Sales', value: formatINR(summary.salesTotal) },
        ],
      };
    }

    return {
      answer: `Operating Expenses for ${scopeLabel} total ${formatINR(summary.expensesTotal)} across ${summary.expensesCount} entries. Your highest operating expense category is "${top.category}" at ${formatINR(top.total)} (${top.count} entries). Inventory purchases (${formatINR(summary.inventoryPurchasesTotal)}) are tracked separately.`,
      citedTransactions: expOnly.slice(0, 5),
      metrics: breakdown.slice(0, 4).map((b) => ({
        label: b.category,
        value: `${formatINR(b.total)} (${b.count})`,
      })),
    };
  }

  // Inventory / stock intent
  if (/\binventory\b|\bstock\b|\bwholesale\b|ಸ್ಟಾಕ್|स्टॉक|സ്റ്റോക്ക്|சரக்கு|స్టాక్/.test(q)) {
    const invRows = scoped.filter((t) => t.entry_type === 'inventory_purchase');
    return {
      answer: `Inventory Purchases for ${scopeLabel}: ${formatINR(summary.inventoryPurchasesTotal)} across ${summary.inventoryCount} entries. Per accounting rules, inventory purchases are tracked separately as stock outflow and are NOT automatically treated as Cost of Goods Sold (COGS).`,
      citedTransactions: invRows.slice(0, 5),
      metrics: [
        { label: 'Inventory Purchases', value: formatINR(summary.inventoryPurchasesTotal) },
        { label: 'Entries', value: String(summary.inventoryCount) },
        { label: 'Sales (Separate)', value: formatINR(summary.salesTotal) },
      ],
    };
  }

  // Default comprehensive deterministic summary (Sales, Expenses, Inventory, Gross vs Net Profit Estimate)
  return {
    answer: `Summary for ${scopeLabel} (${summary.transactionCount} recorded entries): Sales total ${formatINR(summary.salesTotal)} (${summary.salesCount} entries), Operating Expenses total ${formatINR(summary.expensesTotal)} (${summary.expensesCount} entries), and Inventory Purchases total ${formatINR(summary.inventoryPurchasesTotal)} (${summary.inventoryCount} entries, excluded from COGS). Simplified Gross Profit Estimate is ${formatINR(summary.grossProfitEstimate)} and Simplified Net Profit Estimate is ${formatINR(summary.netProfitEstimate)} (Net Cash Movement: ${formatINR(summary.netCashMovement)}).`,
    citedTransactions: scoped.slice(0, 5),
    metrics: [
      { label: 'Sales (Revenue)', value: formatINR(summary.salesTotal) },
      { label: 'Operating Expenses', value: formatINR(summary.expensesTotal) },
      { label: 'Inventory Purchases', value: formatINR(summary.inventoryPurchasesTotal) },
      { label: 'Gross Profit (Est.)', value: formatINR(summary.grossProfitEstimate) },
      { label: 'Net Profit (Est.)', value: formatINR(summary.netProfitEstimate) },
    ],
  };
}
