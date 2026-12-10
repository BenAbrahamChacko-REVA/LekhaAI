import { Suspense } from 'react';
import { connection } from 'next/server';
import { LekhaApp } from '@/components/lekha/LekhaApp';
import { isSarvamConfigured, isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function AppLoader() {
  await connection();
  const supabaseConfigured = isSupabaseConfigured();
  const sarvamConfigured = isSarvamConfigured();

  let initialAuthenticated = false;

  if (supabaseConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      initialAuthenticated = Boolean(user);
    } catch {
      initialAuthenticated = false;
    }
  }

  return (
    <LekhaApp
      supabaseConfigured={supabaseConfigured}
      sarvamConfigured={sarvamConfigured}
      initialAuthenticated={initialAuthenticated}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#faf8f4] flex items-center justify-center text-sm font-medium text-[#52525b]">
          Loading Lekha AI...
        </div>
      }
    >
      <AppLoader />
    </Suspense>
  );
}
