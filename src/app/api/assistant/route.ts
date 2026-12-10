import { NextRequest, NextResponse } from 'next/server';
import { answerBookkeeperQuestion } from '@/lib/assistant';
import { isSupabaseConfigured } from '@/lib/env';
import { DEMO_MERCHANT_PROFILE } from '@/lib/sample-data';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { BookkeepingTransaction, MerchantProfile } from '@/lib/types';

export async function POST(request: NextRequest) {
  let body: { question?: string; demoTransactions?: BookkeepingTransaction[]; demoProfile?: MerchantProfile };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const question = (body.question ?? '').trim();
  if (!question) {
    return NextResponse.json({ error: 'Question is required' }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [{ data: txs, error: txErr }, { data: prof }] = await Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .eq('merchant_id', user.id)
        .order('transaction_date', { ascending: false }),
      supabase.from('merchant_profiles').select('*').eq('id', user.id).maybeSingle(),
    ]);

    if (txErr) {
      return NextResponse.json({ error: txErr.message }, { status: 500 });
    }

    const profile: MerchantProfile = prof ?? {
      ...DEMO_MERCHANT_PROFILE,
      id: user.id,
    };

    const result = answerBookkeeperQuestion(question, (txs ?? []) as BookkeepingTransaction[], profile);
    return NextResponse.json(result);
  }

  // Demo sandbox mode when Supabase is not yet configured
  const demoTxs = Array.isArray(body.demoTransactions) ? body.demoTransactions : [];
  const demoProf = body.demoProfile ?? DEMO_MERCHANT_PROFILE;
  const result = answerBookkeeperQuestion(question, demoTxs, demoProf);
  return NextResponse.json(result);
}
