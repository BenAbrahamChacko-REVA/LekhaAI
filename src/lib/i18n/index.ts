import type { LanguageCode } from '../types';
import { en } from './en';
import { hi } from './hi';
import { kn } from './kn';
import { ml } from './ml';
import { mr } from './mr';
import { ta } from './ta';
import { te } from './te';
import type { Dictionary, LanguageOption } from './types';

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', sarvamCode: 'en-IN', nativeLabel: 'English', englishLabel: 'English', voiceSupported: true },
  { code: 'kn', sarvamCode: 'kn-IN', nativeLabel: 'ಕನ್ನಡ', englishLabel: 'Kannada', voiceSupported: true },
  { code: 'ml', sarvamCode: 'ml-IN', nativeLabel: 'മലയാളം', englishLabel: 'Malayalam', voiceSupported: true },
  { code: 'ta', sarvamCode: 'ta-IN', nativeLabel: 'தமிழ்', englishLabel: 'Tamil', voiceSupported: true },
  { code: 'te', sarvamCode: 'te-IN', nativeLabel: 'తెలుగు', englishLabel: 'Telugu', voiceSupported: true },
  { code: 'hi', sarvamCode: 'hi-IN', nativeLabel: 'हिन्दी', englishLabel: 'Hindi', voiceSupported: true },
  { code: 'mr', sarvamCode: 'mr-IN', nativeLabel: 'मराठी', englishLabel: 'Marathi', voiceSupported: true },
];

export const DICTIONARIES: Record<LanguageCode, Dictionary> = {
  en,
  kn,
  ml,
  ta,
  te,
  hi,
  mr,
};

export function getDictionary(lang: LanguageCode): Dictionary {
  return DICTIONARIES[lang] ?? en;
}

export function getSarvamCodeForLang(lang: LanguageCode) {
  return LANGUAGE_OPTIONS.find((l) => l.code === lang)?.sarvamCode ?? 'en-IN';
}

export type { Dictionary, LanguageOption };
