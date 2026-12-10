'use client';

import { Globe } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LANGUAGE_OPTIONS } from '@/lib/i18n';
import type { LanguageCode } from '@/lib/types';

interface LanguageSelectorProps {
  value: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  label?: string;
}

export function LanguageSelector({ value, onChange, label }: LanguageSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-[#3f3f46]">
        <Globe className="h-4 w-4 text-[#14532d]" />
        {label && <span>{label}</span>}
      </div>
      <Select value={value} onValueChange={(v) => onChange(v as LanguageCode)}>
        <SelectTrigger
          aria-label="Select interface language"
          className="h-10 min-w-[160px] rounded-xl border-[#d6d0c2] bg-white px-3 text-sm font-semibold text-[#18181b]"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LANGUAGE_OPTIONS.map((opt) => (
            <SelectItem key={opt.code} value={opt.code}>
              <span className="font-semibold">{opt.nativeLabel}</span>
              {opt.code !== 'en' && (
                <span className="ml-2 text-xs text-[#52525b]">({opt.englishLabel})</span>
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
