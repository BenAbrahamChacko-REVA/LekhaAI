'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { computeGstBreakdown, formatINR } from '@/lib/accounting';
import type { Dictionary } from '@/lib/i18n';
import type { EntryType, PaymentMode, TransactionDraft } from '@/lib/types';
import {
  ALLOWED_GST_RATES,
  ENTRY_TYPES,
  EXPENSE_CATEGORIES,
  INVENTORY_CATEGORIES,
  PAYMENT_MODES,
  SALE_CATEGORIES,
} from '@/lib/validation';

interface TransactionFormFieldsProps {
  value: TransactionDraft;
  onChange: (next: TransactionDraft) => void;
  dict: Dictionary;
  showGstToggle?: boolean;
}

export function getCategoriesForEntryType(entryType: EntryType): readonly string[] {
  if (entryType === 'sale') return SALE_CATEGORIES;
  if (entryType === 'expense') return EXPENSE_CATEGORIES;
  return INVENTORY_CATEGORIES;
}

export function TransactionFormFields({
  value,
  onChange,
  dict,
  showGstToggle = true,
}: TransactionFormFieldsProps) {
  const categories = getCategoriesForEntryType(value.entry_type);
  const gstPreview = computeGstBreakdown(
    Number(value.amount) || 0,
    value.gst_applicable,
    value.gst_rate
  );

  function handleEntryTypeChange(nextType: EntryType) {
    const allowed = getCategoriesForEntryType(nextType);
    const nextCategory = allowed.includes(value.category) ? value.category : allowed[0];
    onChange({
      ...value,
      entry_type: nextType,
      category: nextCategory,
    });
  }

  return (
    <div className="space-y-5">
      {/* Large high-contrast Entry Type Selector */}
      <div className="space-y-2">
        <Label>{dict.manual.entryType}</Label>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {ENTRY_TYPES.map((type) => {
            const active = value.entry_type === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleEntryTypeChange(type)}
                className={`flex min-h-12 items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? type === 'sale'
                      ? 'border-[#14532d] bg-[#14532d] text-white'
                      : type === 'expense'
                        ? 'border-[#991b1b] bg-[#991b1b] text-white'
                        : 'border-[#92400e] bg-[#92400e] text-white'
                    : 'border-[#d6d0c2] bg-white text-[#27272a] hover:bg-[#f4f1ea]'
                }`}
              >
                {dict.entryTypes[type]}
              </button>
            );
          })}
        </div>
        {value.entry_type === 'inventory_purchase' && (
          <p className="text-xs font-medium text-[#92400e] bg-[#fef3c7] border border-[#fde68a] rounded-lg px-3 py-2">
            {dict.manual.inventoryHint}
          </p>
        )}
      </div>

      {/* Amount & Date */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="tx-amount">{dict.manual.amount}</Label>
          <Input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={value.amount || ''}
            onChange={(e) =>
              onChange({
                ...value,
                amount: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="text-xl font-bold tabular-nums"
            placeholder="500"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tx-date">{dict.manual.date}</Label>
          <Input
            id="tx-date"
            type="date"
            required
            value={value.transaction_date}
            onChange={(e) =>
              onChange({
                ...value,
                transaction_date: e.target.value,
              })
            }
          />
        </div>
      </div>

      {/* Category & Payment Mode */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>{dict.manual.category}</Label>
          <Select
            value={categories.includes(value.category) ? value.category : categories[0]}
            onValueChange={(category) => onChange({ ...value, category })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {dict.categories[cat] ?? cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>{dict.manual.paymentMode}</Label>
          <Select
            value={value.payment_mode}
            onValueChange={(mode) =>
              onChange({ ...value, payment_mode: mode as PaymentMode })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_MODES.map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {dict.paymentModes[mode]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="tx-desc">{dict.manual.description}</Label>
        <Input
          id="tx-desc"
          type="text"
          maxLength={240}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          placeholder={dict.manual.descriptionPlaceholder}
        />
      </div>

      {/* Configurable Optional GST Section (Never assumed) */}
      {showGstToggle && (
        <div className="rounded-xl border border-[#e4dfd3] bg-[#faf8f4] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor="tx-gst-switch" className="text-sm font-semibold">
                {dict.manual.gstApplicable}
              </Label>
            </div>
            <Switch
              id="tx-gst-switch"
              checked={value.gst_applicable}
              onCheckedChange={(checked) =>
                onChange({
                  ...value,
                  gst_applicable: checked,
                  gst_rate: checked ? (value.gst_rate > 0 ? value.gst_rate : 5) : 0,
                })
              }
            />
          </div>

          {value.gst_applicable && (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3 sm:items-end">
              <div className="space-y-1.5">
                <Label>{dict.manual.gstRate}</Label>
                <Select
                  value={String(value.gst_rate)}
                  onValueChange={(v) => onChange({ ...value, gst_rate: Number(v) })}
                >
                  <SelectTrigger className="h-10 bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALLOWED_GST_RATES.filter((r) => r > 0).map((rate) => (
                      <SelectItem key={rate} value={String(rate)}>
                        {rate}%
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-lg bg-white border border-[#e4dfd3] px-3 py-2">
                <p className="text-xs text-[#52525b]">{dict.manual.taxablePreview}</p>
                <p className="text-sm font-bold tabular-nums text-[#18181b]">
                  {formatINR(gstPreview.taxable_amount)}
                </p>
              </div>
              <div className="rounded-lg bg-white border border-[#e4dfd3] px-3 py-2">
                <p className="text-xs text-[#52525b]">{dict.manual.gstPreview}</p>
                <p className="text-sm font-bold tabular-nums text-[#14532d]">
                  {formatINR(gstPreview.gst_amount)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
