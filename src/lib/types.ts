export type LanguageCode = 'en' | 'kn' | 'ml' | 'ta' | 'te' | 'hi' | 'mr';

export type SarvamLanguageCode =
  | 'en-IN'
  | 'kn-IN'
  | 'ml-IN'
  | 'ta-IN'
  | 'te-IN'
  | 'hi-IN'
  | 'mr-IN';

export type EntryType = 'sale' | 'expense' | 'inventory_purchase';

export type PaymentMode = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'credit';

export type TransactionSource = 'manual' | 'voice' | 'seed';

export interface MerchantProfile {
  id: string;
  business_name: string;
  owner_name: string;
  phone: string;
  preferred_language: LanguageCode;
  gst_enabled: boolean;
  gstin: string;
  default_gst_rate: number;
  estimated_cogs_pct: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface BookkeepingTransaction {
  id: string;
  merchant_id: string;
  entry_type: EntryType;
  amount: number;
  category: string;
  payment_mode: PaymentMode;
  transaction_date: string; // YYYY-MM-DD
  description: string;
  source: TransactionSource;
  spoken_language?: string | null;
  transcript?: string | null;
  gst_applicable: boolean;
  gst_rate: number;
  taxable_amount: number;
  gst_amount: number;
  created_at: string;
  updated_at?: string;
}

export interface TransactionDraft {
  entry_type: EntryType;
  amount: number;
  category: string;
  payment_mode: PaymentMode;
  transaction_date: string;
  description: string;
  source: TransactionSource;
  spoken_language?: string | null;
  transcript?: string | null;
  gst_applicable: boolean;
  gst_rate: number;
}

export interface AccountingSummary {
  salesTotal: number;
  salesTaxableTotal: number;
  salesGstCollected: number;
  expensesTotal: number;
  expensesTaxableTotal: number;
  expensesInputGst: number;
  inventoryPurchasesTotal: number;
  inventoryTaxableTotal: number;
  inventoryInputGst: number;
  estimatedCogs: number;
  cogsConfigured: boolean;
  cogsPct: number | null;
  grossProfitEstimate: number;
  netProfitEstimate: number;
  netCashMovement: number;
  transactionCount: number;
  salesCount: number;
  expensesCount: number;
  inventoryCount: number;
}

export interface MonthlyBucket {
  month: string; // YYYY-MM
  label: string;
  sales: number;
  expenses: number;
  inventoryPurchases: number;
  grossProfitEstimate: number;
  netProfitEstimate: number;
}

export interface CategoryBreakdown {
  category: string;
  entry_type: EntryType;
  total: number;
  count: number;
}

export interface PaymentModeBreakdown {
  payment_mode: PaymentMode;
  total: number;
  count: number;
}

export interface GstSummary {
  outputGst: number;
  inputGstExpenses: number;
  inputGstInventory: number;
  totalInputGst: number;
  netGstPosition: number;
  taxableSales: number;
  taxablePurchasesAndExpenses: number;
  gstTaggedCount: number;
  byRate: Array<{
    rate: number;
    taxableSales: number;
    outputGst: number;
    taxableOutflows: number;
    inputGst: number;
  }>;
}

export interface VoiceExtractionResult {
  transcript: string;
  englishInterpretation?: string;
  detectedLanguage: string;
  draft: TransactionDraft;
  confidenceNote: string;
}
