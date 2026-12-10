import { NextRequest, NextResponse } from 'next/server';
import { isSarvamConfigured, isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { extractTransactionFromText } from '@/lib/voice-parser';

const ALLOWED_SARVAM_LANGS = new Set([
  'kn-IN',
  'en-IN',
  'ml-IN',
  'ta-IN',
  'te-IN',
  'hi-IN',
  'mr-IN',
  'unknown',
]);

async function callSarvamStt(
  audioFile: Blob,
  fileName: string,
  languageCode: string,
  mode: 'transcribe' | 'translate',
  apiKey: string
): Promise<{ transcript: string; language_code?: string }> {
  // Sarvam rejects MIME parameters such as ";codecs=opus"; strip to base MIME type.
  const baseMime = (audioFile.type || 'audio/webm').split(';')[0].trim() || 'audio/webm';
  const normalizedBlob = new Blob([await audioFile.arrayBuffer()], { type: baseMime });
  const ext = baseMime.includes('mp4')
    ? 'mp4'
    : baseMime.includes('ogg')
      ? 'ogg'
      : baseMime.includes('wav')
        ? 'wav'
        : 'webm';
  const safeFileName = fileName.includes('.') ? fileName : `recording.${ext}`;

  const form = new FormData();
  form.append('file', normalizedBlob, safeFileName);
  form.append('model', 'saaras:v4');
  form.append('language_code', languageCode);
  form.append('mode', mode);

  const response = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
    },
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Sarvam STT failed (${response.status}): ${errText || response.statusText}`);
  }

  const data = (await response.json()) as {
    transcript?: string;
    language_code?: string;
  };
  return {
    transcript: data.transcript ?? '',
    language_code: data.language_code,
  };
}

export async function POST(request: NextRequest) {
  // Enforce merchant authentication when Supabase is configured
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const contentType = request.headers.get('content-type') || '';

  // Mode A: Text-only phrase extraction fallback (never pretends Sarvam audio API ran)
  if (contentType.includes('application/json')) {
    let body: { text?: string; languageCode?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const text = (body.text ?? '').trim();
    if (!text) {
      return NextResponse.json({ error: 'Phrase text is required' }, { status: 400 });
    }

    const lang = ALLOWED_SARVAM_LANGS.has(body.languageCode ?? '')
      ? (body.languageCode as string)
      : 'en-IN';

    const extraction = extractTransactionFromText(text, text, lang);
    return NextResponse.json({
      mode: 'text_extraction',
      sarvamConfigured: isSarvamConfigured(),
      ...extraction,
    });
  }

  // Mode B: Live audio file transcription via Sarvam AI Saaras v4
  if (!isSarvamConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error:
          'SARVAM_API_KEY is not configured on the server. Live Sarvam Saaras v4 audio transcription requires this server-side API key.',
      },
      { status: 503 }
    );
  }

  const formData = await request.formData();
  const audio = formData.get('audio');
  const rawLang = String(formData.get('languageCode') ?? 'unknown');
  const languageCode = ALLOWED_SARVAM_LANGS.has(rawLang) ? rawLang : 'unknown';

  if (!(audio instanceof Blob) || audio.size === 0) {
    return NextResponse.json({ error: 'Audio recording is empty or missing' }, { status: 400 });
  }

  const apiKey = process.env.SARVAM_API_KEY!;
  const fileName = audio instanceof File && audio.name ? audio.name : 'recording.webm';

  try {
    const nativeRes = await callSarvamStt(audio, fileName, languageCode, 'transcribe', apiKey);
    const nativeTranscript = nativeRes.transcript.trim();
    const detectedLang = nativeRes.language_code || languageCode;

    if (!nativeTranscript) {
      return NextResponse.json(
        { error: 'No speech detected in the recording. Please speak clearly and try again.' },
        { status: 422 }
      );
    }

    let englishInterpretation = nativeTranscript;
    if (detectedLang !== 'en-IN') {
      try {
        const translatedRes = await callSarvamStt(audio, fileName, languageCode, 'translate', apiKey);
        if (translatedRes.transcript.trim()) {
          englishInterpretation = translatedRes.transcript.trim();
        }
      } catch {
        // Proceed with native transcript extraction if secondary translate call fails
      }
    }

    const extraction = extractTransactionFromText(
      englishInterpretation,
      nativeTranscript,
      detectedLang
    );

    return NextResponse.json({
      mode: 'sarvam_saaras_v4',
      sarvamConfigured: true,
      ...extraction,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sarvam transcription error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
