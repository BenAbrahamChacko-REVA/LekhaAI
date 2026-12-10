import { computeGstBreakdown } from './accounting';
import type { BookkeepingTransaction, MerchantProfile } from './types';

function daysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DEMO_MERCHANT_PROFILE: MerchantProfile = {
  id: 'demo-merchant',
  business_name: 'Sri Lakshmi Kirana & General Store',
  owner_name: 'Ramesh Gowda',
  phone: '+91 98450 11223',
  preferred_language: 'en',
  gst_enabled: true,
  gstin: '29ABCDE1234F1Z5',
  default_gst_rate: 5,
  estimated_cogs_pct: null,
};

interface SeedSpec {
  daysAgo: number;
  entry_type: BookkeepingTransaction['entry_type'];
  amount: number;
  category: string;
  payment_mode: BookkeepingTransaction['payment_mode'];
  description: string;
  source: BookkeepingTransaction['source'];
  spoken_language?: string | null;
  transcript?: string | null;
  gst_applicable: boolean;
  gst_rate: number;
}

const SAMPLE_SPECS: SeedSpec[] = [
  {
    daysAgo: 0,
    entry_type: 'sale',
    amount: 1450,
    category: 'Groceries & Staples',
    payment_mode: 'upi',
    description: 'Morning rice, toor dal and cooking oil counter sales',
    source: 'voice',
    spoken_language: 'kn-IN',
    transcript: 'ಬೆಳಿಗ್ಗೆ ಅಕ್ಕಿ, ತೊಗರಿ ಬೇಳೆ ಮತ್ತು ಎಣ್ಣೆ 1450 ರೂಪಾಯಿ ಯುಪಿಐ ಮಾರಾಟ',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 0,
    entry_type: 'sale',
    amount: 680,
    category: 'Dairy & Bakery',
    payment_mode: 'cash',
    description: 'Nandini milk packets, curd and bread sales',
    source: 'manual',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 0,
    entry_type: 'expense',
    amount: 240,
    category: 'Transport & Delivery',
    payment_mode: 'cash',
    description: 'Auto rickshaw fare for morning vegetable pickup',
    source: 'voice',
    spoken_language: 'kn-IN',
    transcript: 'ತರಕಾರಿ ತರಲು ಆಟೋ ಬಾಡಿಗೆ 240 ರೂಪಾಯಿ ನಗದು ಖರ್ಚು',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 1,
    entry_type: 'sale',
    amount: 2360,
    category: 'Beverages & Snacks',
    payment_mode: 'upi',
    description: 'Tea powder, biscuits and packaged drinks (GST 18%)',
    source: 'manual',
    gst_applicable: true,
    gst_rate: 18,
  },
  {
    daysAgo: 1,
    entry_type: 'inventory_purchase',
    amount: 12500,
    category: 'Wholesale Groceries',
    payment_mode: 'bank_transfer',
    description: 'APMC mandi 250kg Sona Masoori rice & dal stock restock',
    source: 'manual',
    gst_applicable: true,
    gst_rate: 5,
  },
  {
    daysAgo: 2,
    entry_type: 'sale',
    amount: 1920,
    category: 'Vegetables & Fruits',
    payment_mode: 'cash',
    description: 'Fresh tomato, onion and banana evening counter sales',
    source: 'manual',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 3,
    entry_type: 'expense',
    amount: 1450,
    category: 'Electricity & Water',
    payment_mode: 'upi',
    description: 'BESCOM shop electricity bill for refrigerator & lights',
    source: 'manual',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 5,
    entry_type: 'sale',
    amount: 3150,
    category: 'Personal Care',
    payment_mode: 'card',
    description: 'Soaps, shampoo sachets and detergent packs (GST 18%)',
    source: 'manual',
    gst_applicable: true,
    gst_rate: 18,
  },
  {
    daysAgo: 7,
    entry_type: 'expense',
    amount: 6500,
    category: 'Shop Rent',
    payment_mode: 'bank_transfer',
    description: 'Monthly shop rent transfer to landlord',
    source: 'manual',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 9,
    entry_type: 'sale',
    amount: 2890,
    category: 'Groceries & Staples',
    payment_mode: 'credit',
    description: 'Monthly ration credit (udhar) for regular family account',
    source: 'manual',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 14,
    entry_type: 'inventory_purchase',
    amount: 8400,
    category: 'Beverage Stock',
    payment_mode: 'upi',
    description: 'Distributor stock: packaged juice, biscuits & soap cartons',
    source: 'manual',
    gst_applicable: true,
    gst_rate: 12,
  },
  {
    daysAgo: 28,
    entry_type: 'sale',
    amount: 18400,
    category: 'Groceries & Staples',
    payment_mode: 'upi',
    description: 'Last month consolidated UPI counter summary',
    source: 'seed',
    gst_applicable: true,
    gst_rate: 5,
  },
  {
    daysAgo: 30,
    entry_type: 'expense',
    amount: 6500,
    category: 'Shop Rent',
    payment_mode: 'bank_transfer',
    description: 'Last month shop rent',
    source: 'seed',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 32,
    entry_type: 'expense',
    amount: 4000,
    category: 'Staff Wages',
    payment_mode: 'cash',
    description: 'Helper assistant monthly wages',
    source: 'seed',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 62,
    entry_type: 'sale',
    amount: 16200,
    category: 'Groceries & Staples',
    payment_mode: 'cash',
    description: 'Two months ago counter cash sales summary',
    source: 'seed',
    gst_applicable: false,
    gst_rate: 0,
  },
  {
    daysAgo: 64,
    entry_type: 'inventory_purchase',
    amount: 9800,
    category: 'Wholesale Groceries',
    payment_mode: 'bank_transfer',
    description: 'Two months ago wholesale sugar & edible oil stock',
    source: 'seed',
    gst_applicable: true,
    gst_rate: 5,
  },
  {
    daysAgo: 65,
    entry_type: 'expense',
    amount: 7200,
    category: 'Shop Rent',
    payment_mode: 'bank_transfer',
    description: 'Two months ago shop rent & power bill',
    source: 'seed',
    gst_applicable: false,
    gst_rate: 0,
  },
];

export function buildSampleTransactions(merchantId: string): BookkeepingTransaction[] {
  return SAMPLE_SPECS.map((spec, idx) => {
    const gst = computeGstBreakdown(spec.amount, spec.gst_applicable, spec.gst_rate);
    const txDate = daysAgoISO(spec.daysAgo);
    return {
      id: `demo-tx-${idx + 1}`,
      merchant_id: merchantId,
      entry_type: spec.entry_type,
      amount: spec.amount,
      category: spec.category,
      payment_mode: spec.payment_mode,
      transaction_date: txDate,
      description: spec.description,
      source: spec.source,
      spoken_language: spec.spoken_language ?? null,
      transcript: spec.transcript ?? null,
      gst_applicable: gst.gst_applicable,
      gst_rate: gst.gst_rate,
      taxable_amount: gst.taxable_amount,
      gst_amount: gst.gst_amount,
      created_at: new Date(Date.now() - spec.daysAgo * 86400000).toISOString(),
    };
  });
}

export function buildSeedInsertRows(merchantId: string) {
  return SAMPLE_SPECS.map((spec) => {
    const gst = computeGstBreakdown(spec.amount, spec.gst_applicable, spec.gst_rate);
    return {
      merchant_id: merchantId,
      entry_type: spec.entry_type,
      amount: spec.amount,
      category: spec.category,
      payment_mode: spec.payment_mode,
      transaction_date: daysAgoISO(spec.daysAgo),
      description: spec.description,
      source: 'seed' as const,
      spoken_language: spec.spoken_language ?? null,
      transcript: spec.transcript ?? null,
      gst_applicable: gst.gst_applicable,
      gst_rate: gst.gst_rate,
      taxable_amount: gst.taxable_amount,
      gst_amount: gst.gst_amount,
    };
  });
}
