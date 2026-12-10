'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { TransactionFormFields } from './TransactionFormFields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LANGUAGE_OPTIONS, getSarvamCodeForLang } from '@/lib/i18n';
import type { Dictionary } from '@/lib/i18n';
import type {
  LanguageCode,
  SarvamLanguageCode,
  TransactionDraft,
  VoiceExtractionResult,
} from '@/lib/types';

interface VoiceBookkeeperViewProps {
  dict: Dictionary;
  uiLang: LanguageCode;
  sarvamConfigured: boolean;
  onSaveTransaction: (draft: TransactionDraft) => Promise<void>;
}

const SAMPLE_PHRASES: Array<{ label: string; lang: SarvamLanguageCode; phrase: string }> = [
  {
    label: 'Kannada (Sale)',
    lang: 'kn-IN',
    phrase: 'ಅಕ್ಕಿ ಮತ್ತು ಎಣ್ಣೆ ಮಾರಾಟ 1250 ರೂಪಾಯಿ ಯುಪಿಐ',
  },
  {
    label: 'Tamil (Sale)',
    lang: 'ta-IN',
    phrase: 'பால் மற்றும் பிரட் விற்பனை 420 ரூபாய் ரொக்கம்',
  },
  {
    label: 'Telugu (Expense)',
    lang: 'te-IN',
    phrase: 'ఆటో రవాణా ఖర్చు 250 రూపాయలు నగదు',
  },
  {
    label: 'Malayalam (Sale)',
    lang: 'ml-IN',
    phrase: 'പച്ചക്കറി വിൽപ്പന 680 രൂപ യുപിഐ',
  },
  {
    label: 'Hindi (Inventory)',
    lang: 'hi-IN',
    phrase: 'थोक किराना स्टॉक खरीदा 4500 रुपये बैंक ट्रांसफर',
  },
  {
    label: 'Marathi (Expense)',
    lang: 'mr-IN',
    phrase: 'दुकानाचे भाडे 6000 रुपये बँक ट्रान्सफर खर्च',
  },
  {
    label: 'English (Sale w/ GST)',
    lang: 'en-IN',
    phrase: 'Sold biscuits and tea powder 1180 rupees via UPI with 18% GST',
  },
];

export function VoiceBookkeeperView({
  dict,
  uiLang,
  sarvamConfigured,
  onSaveTransaction,
}: VoiceBookkeeperViewProps) {
  const [spokenLangOverride, setSpokenLangOverride] = useState<SarvamLanguageCode | null>(null);
  const spokenLang = spokenLangOverride ?? getSarvamCodeForLang(uiLang);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [phraseInput, setPhraseInput] = useState('');
  const [extraction, setExtraction] = useState<VoiceExtractionResult | null>(null);
  const [editableDraft, setEditableDraft] = useState<TransactionDraft | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  async function startRecording() {
    setError(null);
    setSuccessMsg(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError(dict.voice.micUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const rawMime = recorder.mimeType || 'audio/webm';
        const cleanMime = rawMime.split(';')[0].trim() || 'audio/webm';
        const blob = new Blob(chunksRef.current, {
          type: cleanMime,
        });
        await submitAudioBlob(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setSeconds(0);

      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev + 1 >= 30) {
            stopRecording();
            return 30;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setError(dict.voice.micUnavailable);
    }
  }

  function stopRecording() {
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }

  async function submitAudioBlob(blob: Blob) {
    setTranscribing(true);
    setError(null);

    try {
      const ext = blob.type.includes('mp4')
        ? 'mp4'
        : blob.type.includes('ogg')
          ? 'ogg'
          : blob.type.includes('wav')
            ? 'wav'
            : 'webm';
      const formData = new FormData();
      formData.append('audio', blob, `voice-entry.${ext}`);
      formData.append('languageCode', spokenLang);

      const res = await fetch('/api/voice/transcribe', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice transcription failed');
      }

      setExtraction(data as VoiceExtractionResult);
      setEditableDraft(data.draft as TransactionDraft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription error');
    } finally {
      setTranscribing(false);
    }
  }

  async function handlePhraseExtract(phraseText?: string, overrideLang?: SarvamLanguageCode) {
    const text = (phraseText ?? phraseInput).trim();
    if (!text) return;

    setTranscribing(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          languageCode: overrideLang ?? spokenLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Extraction failed');
      }
      setExtraction(data as VoiceExtractionResult);
      setEditableDraft(data.draft as TransactionDraft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction error');
    } finally {
      setTranscribing(false);
    }
  }

  async function handleConfirmSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editableDraft) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveTransaction(editableDraft);
      setSuccessMsg(dict.voice.savedSuccess);
      setExtraction(null);
      setEditableDraft(null);
      setPhraseInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-2xl">{dict.voice.title}</CardTitle>
              <CardDescription className="mt-1 text-base">{dict.voice.subtitle}</CardDescription>
            </div>
            <Badge variant={sarvamConfigured ? 'default' : 'amber'}>
              Sarvam Saaras v4: {sarvamConfigured ? 'Ready' : 'SARVAM_API_KEY Required'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {!sarvamConfigured && (
            <div className="flex items-start gap-3 rounded-xl border border-[#fde68a] bg-[#fef3c7] p-4 text-sm text-[#92400e]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">{dict.voice.sarvamMissingTitle}</p>
                <p>{dict.voice.sarvamMissingDesc}</p>
              </div>
            </div>
          )}

          {/* Language & Big Microphone Control */}
          <div className="grid grid-cols-1 gap-5 rounded-2xl border border-[#e4dfd3] bg-[#faf8f4] p-6 sm:grid-cols-2 sm:items-center">
            <div className="space-y-2">
              <Label>{dict.voice.spokenLangLabel}</Label>
              <Select
                value={spokenLang}
                onValueChange={(v) => setSpokenLangOverride(v as SarvamLanguageCode)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.sarvamCode} value={opt.sarvamCode}>
                      {opt.nativeLabel} ({opt.englishLabel} • {opt.sarvamCode})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-[#52525b]">
                Supports Kannada, English, Malayalam, Tamil, Telugu, Hindi & Marathi.
              </p>
            </div>

            <div className="flex flex-col items-center justify-center gap-3">
              {!recording ? (
                <Button
                  type="button"
                  size="lg"
                  className="h-16 w-full text-lg"
                  disabled={transcribing}
                  onClick={startRecording}
                >
                  <Mic className="h-6 w-6" />
                  {transcribing ? dict.voice.transcribing : dict.voice.startRecording}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  variant="destructive"
                  className="h-16 w-full text-lg"
                  onClick={stopRecording}
                >
                  <Square className="h-5 w-5 fill-current" />
                  {dict.voice.stopRecording} ({seconds}s / 30s)
                </Button>
              )}

              {recording && (
                <div className="flex items-center gap-2 text-sm font-medium text-[#991b1b]">
                  <Volume2 className="h-4 w-4" />
                  <span>{dict.voice.recordingInProgress}</span>
                </div>
              )}
            </div>
          </div>

          {/* Phrase Extraction / Quick Test Bar */}
          <div className="space-y-3 rounded-2xl border border-[#e4dfd3] bg-white p-5">
            <Label htmlFor="phrase-input">{dict.voice.phraseTestLabel}</Label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                id="phrase-input"
                value={phraseInput}
                onChange={(e) => setPhraseInput(e.target.value)}
                placeholder={dict.voice.phraseTestPlaceholder}
              />
              <Button
                type="button"
                variant="secondary"
                className="shrink-0"
                disabled={transcribing || !phraseInput.trim()}
                onClick={() => handlePhraseExtract()}
              >
                <Sparkles className="h-4 w-4 text-[#14532d]" />
                {dict.voice.extractFromTextBtn}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {SAMPLE_PHRASES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setSpokenLangOverride(sample.lang);
                    setPhraseInput(sample.phrase);
                    handlePhraseExtract(sample.phrase, sample.lang);
                  }}
                  className="rounded-lg border border-[#e4dfd3] bg-[#faf8f4] px-2.5 py-1 text-xs font-medium text-[#27272a] hover:bg-[#ecfdf5] hover:border-[#bbf7d0] cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#991b1b]">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-[#bbf7d0] bg-[#ecfdf5] px-4 py-3 text-sm font-semibold text-[#14532d]">
              <CheckCircle2 className="h-5 w-5" />
              <span>{successMsg}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Mandatory Confirmation & Edit Screen Before Saving */}
      {extraction && editableDraft && (
        <Card className="border-2 border-[#14532d]">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-xl text-[#14532d]">{dict.voice.confirmTitle}</CardTitle>
                <CardDescription>{dict.voice.confirmSubtitle}</CardDescription>
              </div>
              <Badge variant="default">{extraction.detectedLanguage}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConfirmSave} className="space-y-6">
              <div className="rounded-xl border border-[#e4dfd3] bg-[#faf8f4] p-4 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#52525b]">
                  {dict.voice.transcriptLabel}
                </p>
                <p className="text-base font-medium text-[#18181b]">{extraction.transcript}</p>
                {extraction.englishInterpretation && (
                  <p className="text-xs text-[#52525b]">
                    English: {extraction.englishInterpretation}
                  </p>
                )}
                <p className="text-xs text-[#14532d] pt-1">{extraction.confidenceNote}</p>
              </div>

              <p className="text-sm font-medium text-[#52525b]">{dict.voice.editHint}</p>

              <TransactionFormFields
                value={editableDraft}
                onChange={setEditableDraft}
                dict={dict}
              />

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setExtraction(null);
                    setEditableDraft(null);
                  }}
                >
                  {dict.voice.discardBtn}
                </Button>
                <Button type="submit" size="lg" disabled={saving}>
                  {saving ? dict.manual.savingBtn : dict.voice.saveConfirmedBtn}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
