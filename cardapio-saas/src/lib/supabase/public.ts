import { createClient } from '@supabase/supabase-js'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase/config'

/**
 * Cliente anônimo (sem cookies/sessão) usado nas páginas públicas.
 * Só enxerga o que as policies de RLS liberam para o papel "anon".
 */
export const supabasePublic = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
