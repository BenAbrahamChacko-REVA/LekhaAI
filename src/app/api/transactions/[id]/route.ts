import { NextRequest, NextResponse } from 'next/server';
import { computeGstBreakdown } from '@/lib/accounting';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { transactionUpdateSchema } from '@/lib/validation';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const parsed = transactionUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { data: existing, error: fetchError } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .eq('merchant_id', user.id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
  }

  const input = parsed.data;
  const nextAmount = input.amount ?? Number(existing.amount);
  const nextGstApplicable = input.gst_applicable ?? Boolean(existing.gst_applicable);
  const nextGstRate = input.gst_rate ?? Number(existing.gst_rate ?? 0);
  const gst = computeGstBreakdown(nextAmount, nextGstApplicable, nextGstRate);

  const updatePayload = {
    ...(input.entry_type !== undefined ? { entry_type: input.entry_type } : {}),
    ...(input.amount !== undefined ? { amount: Number(nextAmount.toFixed(2)) } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.payment_mode !== undefined ? { payment_mode: input.payment_mode } : {}),
    ...(input.transaction_date !== undefined ? { transaction_date: input.transaction_date } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    gst_applicable: gst.gst_applicable,
    gst_rate: gst.gst_rate,
    taxable_amount: gst.taxable_amount,
    gst_amount: gst.gst_amount,
  };

  const { data, error } = await supabase
    .from('transactions')
    .update(updatePayload)
    .eq('id', id)
    .eq('merchant_id', user.id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ transaction: data });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .eq('merchant_id', user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true, id });
}
