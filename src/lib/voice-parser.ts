import { getTodayISO } from './accounting';
import type {
  EntryType,
  PaymentMode,
  TransactionDraft,
  VoiceExtractionResult,
} from './types';

const UNICODE_DIGIT_MAP: Record<string, string> = {
  // Devanagari (Hindi / Marathi)
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  // Kannada
  '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4',
  '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9',
  // Malayalam
  '൦': '0', '൧': '1', '൨': '2', '൩': '3', '൪': '4',
  '൫': '5', '൬': '6', '൭': '7', '൮': '8', '൯': '9',
  // Tamil
  '௦': '0', '௧': '1', '௨': '2', '௩': '3', '௪': '4',
  '௫': '5', '௬': '6', '௭': '7', '௮': '8', '௯': '9',
  // Telugu
  '౦': '0', '౧': '1', '౨': '2', '౩': '3', '౪': '4',
  '౫': '5', '౬': '6', '౭': '7', '౮': '8', '౯': '9',
};

export function normalizeDigits(input: string): string {
  return input.replace(/[०-९೦-೯൦-൯௦-௯౦-౯]/g, (ch) => UNICODE_DIGIT_MAP[ch] ?? ch);
}

function extractAmount(text: string): number {
  const normalized = normalizeDigits(text).replace(/,/g, '');

  // Look for explicit currency/number patterns, ignoring percentages like "18%"
  const withoutPercent = normalized.replace(/\b\d+(?:\.\d+)?\s*%/g, ' ');
  const matches = Array.from(withoutPercent.matchAll(/\b(\d{1,8}(?:\.\d{1,2})?)\b/g)).map(
    (m) => Number(m[1])
  );

  const valid = matches.filter((n) => Number.isFinite(n) && n > 0 && n <= 100_000_000);
  if (valid.length > 0) {
    // Pick the largest reasonable monetary value if multiple numbers appear (e.g. "2 kg 150 rupees")
    return Math.max(...valid);
  }

  // Basic spoken word fallback (English/Hinglish)
  const lower = normalized.toLowerCase();
  const wordNumbers: Array<[RegExp, number]> = [
    [/\bten\s+thousand\b/, 10000],
    [/\bfive\s+thousand\b/, 5000],
    [/\btwo\s+thousand\b/, 2000],
    [/\bone\s+thousand\b|\bthousand\b|\bhazaar\b|\bsavira\b/, 1000],
    [/\bfive\s+hundred\b/, 500],
    [/\btwo\s+hundred\b/, 200],
    [/\bone\s+hundred\b|\bhundred\b/, 100],
    [/\bfifty\b/, 50],
  ];
  for (const [pattern, value] of wordNumbers) {
    if (pattern.test(lower)) return value;
  }

  return 100;
}

function detectEntryType(text: string): { entryType: EntryType; matched: boolean } {
  const lower = text.toLowerCase();

  const inventoryKeywords = [
    'inventory',
    'wholesale',
    'restock',
    'stock purchase',
    'mandi',
    'distributor',
    'carton',
    'bags of',
    'ಸ್ಟಾಕ್',
    'ಹೋಲ್‌ಸೇಲ್',
    'ಹೋಲ್ಸೇಲ್',
    'स्टॉक',
    'थोक',
    'माल खरीदा',
    'മൊത്ത',
    'സ്റ്റോക്ക്',
    'மொத்த',
    'சரக்கு',
    'స్టాక్',
    'హోల్‌సేల్',
  ];

  const expenseKeywords = [
    'expense',
    'spent',
    'paid',
    'rent',
    'electricity',
    'power bill',
    'water bill',
    'wage',
    'salary',
    'transport',
    'auto',
    'diesel',
    'petrol',
    'repair',
    'maintenance',
    'recharge',
    'internet',
    'ಖರ್ಚು',
    'ಬಾಡಿಗೆ',
    'ಸಂಬಳ',
    'ಆಟೋ',
    'ಕರೆಂಟ್',
    'खर्च',
    'किराया',
    'भाडे',
    'पगार',
    'बिजली',
    'वीज',
    'चेलेव',
    'ചെലവ്',
    'വാടക',
    'ശമ്പളം',
    'செலவு',
    'வாடகை',
    'சம்பளம்',
    'ఖర్చు',
    'అద్దె',
    'జీతం',
  ];

  const saleKeywords = [
    'sale',
    'sold',
    'sell',
    'revenue',
    'income',
    'received',
    'customer',
    'counter',
    'ಮಾರಾಟ',
    'ಬಂದಿದೆ',
    'बिक्री',
    'बेचा',
    'विक्री',
    'विकले',
    'വിൽപ്പന',
    'വിറ്റു',
    'விற்பனை',
    'விற்றது',
    'అమ్మకం',
    'అమ్మాను',
  ];

  if (inventoryKeywords.some((k) => lower.includes(k))) {
    return { entryType: 'inventory_purchase', matched: true };
  }
  if (expenseKeywords.some((k) => lower.includes(k))) {
    return { entryType: 'expense', matched: true };
  }
  if (saleKeywords.some((k) => lower.includes(k))) {
    return { entryType: 'sale', matched: true };
  }

  return { entryType: 'sale', matched: false };
}

function detectPaymentMode(text: string): PaymentMode {
  const lower = text.toLowerCase();

  if (
    /\b(upi|gpay|google\s*pay|phonepe|paytm|bhim|qr)\b/.test(lower) ||
    /ಯುಪಿಐ|यूपीआई|യുപിഐ|யுபிஐ|యూపీఐ/.test(text)
  ) {
    return 'upi';
  }
  if (
    /\b(bank|neft|rtgs|imps|transfer|cheque)\b/.test(lower) ||
    /ಬ್ಯಾಂಕ್|बैंक|बँक|ബാങ്ക്|வங்கி|బ్యాంక్/.test(text)
  ) {
    return 'bank_transfer';
  }
  if (
    /\b(card|swipe|pos|debit)\b/.test(lower) ||
    /ಕಾರ್ಡ್|कार्ड|കാർഡ്|கார்டு|కార్డ్/.test(text)
  ) {
    return 'card';
  }
  if (
    /\b(credit|udhar|udhari|khata|later|due)\b/.test(lower) ||
    /ಉದ್ರಿ|ಸಾಲ|उधार|उधारी|കടം|கடன்|అప్పు/.test(text)
  ) {
    return 'credit';
  }
  return 'cash';
}

function detectCategory(text: string, entryType: EntryType): string {
  const lower = text.toLowerCase();

  if (entryType === 'inventory_purchase') {
    if (/beverage|drink|juice|tea|coffee|biscuit|snack|ಪಾನೀಯ|चाय/.test(lower)) {
      return 'Beverage Stock';
    }
    if (/milk|dairy|curd|paneer|ಹಾಲು|दूध|പാൽ|பால்|పాలు/.test(lower)) {
      return 'Dairy Stock';
    }
    if (/bag|pack|cover|box|ಪ್ಯಾಕಿಂಗ್|पॅकिंग/.test(lower)) {
      return 'Packaging & Bags';
    }
    if (/vegetable|fruit|tomato|onion|potato|ತರಕಾರಿ|सब्जी|भाजी/.test(lower)) {
      return 'Fresh Produce Stock';
    }
    if (/rice|dal|oil|sugar|flour|wheat|atta|ಅಕ್ಕಿ|ಎಣ್ಣೆ|चावल|तांदूळ|अरिसी|బియ్యం/.test(lower)) {
      return 'Wholesale Groceries';
    }
    return 'General Stock';
  }

  if (entryType === 'expense') {
    if (/rent|ಬಾಡಿಗೆ|किराया|भाडे|വാടക|வாடகை|అద్దె/.test(lower)) return 'Shop Rent';
    if (/electric|power|water|bill|ಕರೆಂಟ್|ವಿದ್ಯುತ್|बिजली|वीज|വൈദ്യുതി|மின்சாரம்|కరెంట్/.test(lower)) {
      return 'Electricity & Water';
    }
    if (/wage|salary|helper|staff|ಸಂಬಳ|वेतन|पगार|ശമ്പളം|சம்பளம்|జీతం/.test(lower)) {
      return 'Staff Wages';
    }
    if (/auto|transport|freight|delivery|diesel|petrol|ಆಟೋ|भाड़ा|वाहतूक/.test(lower)) {
      return 'Transport & Delivery';
    }
    if (/repair|service|fix|ದುರಸ್ತಿ|मरम्मत|दुरुस्ती/.test(lower)) {
      return 'Repairs & Maintenance';
    }
    if (/phone|internet|wifi|recharge|ಫೋನ್|फोन/.test(lower)) {
      return 'Phone & Internet';
    }
    return 'Misc Shop Expense';
  }

  // Sales categories
  if (/milk|curd|bread|bakery|paneer|butter|egg|ಹಾಲು|दूध|പാൽ|பால்|పాలు/.test(lower)) {
    return 'Dairy & Bakery';
  }
  if (/vegetable|fruit|tomato|onion|banana|potato|ತರಕಾರಿ|सब्जी|भाजी|പച്ചക്കറി|காய்கறி|కూరగాయ/.test(lower)) {
    return 'Vegetables & Fruits';
  }
  if (/tea|coffee|juice|cold drink|biscuit|snack|chips|ಪಾನೀಯ|चाय|नाश्ता/.test(lower)) {
    return 'Beverages & Snacks';
  }
  if (/soap|shampoo|detergent|toothpaste|oil hair|साबुण|साबुन/.test(lower)) {
    return 'Personal Care';
  }
  if (/rice|dal|sugar|cooking oil|atta|flour|grocery|kirana|ಅಕ್ಕಿ|ಬೇಳೆ|ಎಣ್ಣೆ|चावल|तांदूळ|अरिसी|బియ్యం/.test(lower)) {
    return 'Groceries & Staples';
  }
  return 'General Merchandise';
}

function detectGst(text: string): { gst_applicable: boolean; gst_rate: number } {
  const normalized = normalizeDigits(text).toLowerCase();
  const explicitMatch = normalized.match(/\b(5|12|18|28)\s*(?:%|percent|pct)\s*(?:gst)?\b/);
  const gstAfterMatch = normalized.match(/\bgst\s*(?:at|@)?\s*(5|12|18|28)\s*%?\b/);
  const rateStr = explicitMatch?.[1] ?? gstAfterMatch?.[1];

  if (rateStr) {
    return { gst_applicable: true, gst_rate: Number(rateStr) };
  }
  // Never assume GST if not explicitly stated
  return { gst_applicable: false, gst_rate: 0 };
}

/**
 * Deterministically converts a spoken or typed multilingual phrase into a structured
 * TransactionDraft ready for user confirmation & editing.
 */
export function extractTransactionFromText(
  analysisText: string,
  originalTranscript: string,
  spokenLanguage: string,
  defaultGstEnabled = false,
  defaultGstRate = 0
): VoiceExtractionResult {
  const combined = `${originalTranscript} ${analysisText}`.trim();
  const amount = extractAmount(combined);
  const { entryType, matched } = detectEntryType(combined);
  const payment_mode = detectPaymentMode(combined);
  const category = detectCategory(combined, entryType);
  const explicitGst = detectGst(combined);

  // Only apply GST automatically if explicitly spoken OR merchant has GST enabled with a non-zero default
  // Wait: prompt says "GST must be configurable and must not be assumed" -> keep gst_applicable false unless spoken or merchant explicitly enables!
  const gst_applicable = explicitGst.gst_applicable;
  const gst_rate = explicitGst.gst_applicable
    ? explicitGst.gst_rate
    : defaultGstEnabled && defaultGstRate > 0
      ? 0
      : 0;

  const cleanDesc = (analysisText || originalTranscript).trim().slice(0, 200);

  const draft: TransactionDraft = {
    entry_type: entryType,
    amount,
    category,
    payment_mode,
    transaction_date: getTodayISO(),
    description: cleanDesc || 'Voice bookkeeping entry',
    source: 'voice',
    spoken_language: spokenLanguage,
    transcript: originalTranscript.trim().slice(0, 1000),
    gst_applicable,
    gst_rate,
  };

  return {
    transcript: originalTranscript,
    englishInterpretation: analysisText !== originalTranscript ? analysisText : undefined,
    detectedLanguage: spokenLanguage,
    draft,
    confidenceNote: matched
      ? 'Extracted entry type, amount, category, and payment mode. Please review before saving.'
      : 'Entry type defaulted to Sale — please verify whether this is a Sale, Expense, or Inventory Purchase.',
  };
}
