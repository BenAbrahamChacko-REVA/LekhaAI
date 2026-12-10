import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { buildSeedInsertRows } from '@/lib/sample-data';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rows = buildSeedInsertRows(user.id);
  const { data, error } = await supabase.from('transactions').insert(rows).select('*');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ insertedCount: data?.length ?? 0, transactions: data ?? [] }, { status: 201 });
}
