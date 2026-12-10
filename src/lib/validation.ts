import { z } from 'zod';

export const ENTRY_TYPES = ['sale', 'expense', 'inventory_purchase'] as const;
export const PAYMENT_MODES = ['cash', 'upi', 'card', 'bank_transfer', 'credit'] as const;
export const LANGUAGES = ['en', 'kn', 'ml', 'ta', 'te', 'hi', 'mr'] as const;
export const ALLOWED_GST_RATES = [0, 5, 12, 18, 28] as const;

export const SALE_CATEGORIES = [
  'Groceries & Staples',
  'Dairy & Bakery',
  'Vegetables & Fruits',
  'Beverages & Snacks',
  'Personal Care',
  'General Merchandise',
  'Services & Tailoring',
  'Other Sales',
] as const;

export const EXPENSE_CATEGORIES = [
  'Shop Rent',
  'Electricity & Water',
  'Staff Wages',
  'Transport & Delivery',
  'Repairs & Maintenance',
  'Phone & Internet',
  'Misc Shop Expense',
] as const;

export const INVENTORY_CATEGORIES = [
  'Wholesale Groceries',
  'Beverage Stock',
  'Dairy Stock',
  'Packaging & Bags',
  'Fresh Produce Stock',
  'General Stock',
] as const;

export const ALL_CATEGORIES = [
  ...SALE_CATEGORIES,
  ...EXPENSE_CATEGORIES,
  ...INVENTORY_CATEGORIES,
] as const;

export const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const transactionInputSchema = z.object({
  entry_type: z.enum(ENTRY_TYPES),
  amount: z.coerce
    .number()
    .finite('Amount must be a valid number')
    .positive('Amount must be greater than 0')
    .max(100_000_000, 'Amount exceeds single entry limit (10,00,00,000)'),
  category: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .max(60, 'Category must be 60 characters or fewer'),
  payment_mode: z.enum(PAYMENT_MODES),
  transaction_date: z
    .string()
    .regex(dateRegex, 'Date must be in YYYY-MM-DD format'),
  description: z
    .string()
    .trim()
    .max(240, 'Description must be 240 characters or fewer')
    .optional()
    .default(''),
  source: z.enum(['manual', 'voice', 'seed']).optional().default('manual'),
  spoken_language: z.string().trim().max(20).nullable().optional(),
  transcript: z.string().trim().max(1000).nullable().optional(),
  gst_applicable: z.boolean().optional().default(false),
  gst_rate: z.coerce
    .number()
    .finite()
    .min(0)
    .max(28)
    .optional()
    .default(0),
});

export const transactionUpdateSchema = transactionInputSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update' }
);

export const merchantProfileSchema = z.object({
  business_name: z.string().trim().min(1, 'Business name is required').max(100),
  owner_name: z.string().trim().max(80).optional().default(''),
  phone: z.string().trim().max(20).optional().default(''),
  preferred_language: z.enum(LANGUAGES).default('en'),
  gst_enabled: z.boolean().default(false),
  gstin: z
    .string()
    .trim()
    .max(15, 'GSTIN must be 15 characters or fewer')
    .optional()
    .default(''),
  default_gst_rate: z.coerce.number().min(0).max(28).default(0),
  estimated_cogs_pct: z.coerce.number().min(0).max(100).nullable().optional().default(null),
});

export type ValidatedTransactionInput = z.infer<typeof transactionInputSchema>;
export type ValidatedMerchantProfileInput = z.infer<typeof merchantProfileSchema>;
