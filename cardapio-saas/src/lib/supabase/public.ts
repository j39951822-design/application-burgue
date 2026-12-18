import { createClient } from '@supabase/supabase-js'

/**
 * Cliente anônimo (sem cookies/sessão) usado nas páginas públicas.
 * Só enxerga o que as policies de RLS liberam para o papel "anon".
 */
export const supabasePublic = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
)
