import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL } from '@/lib/supabase/config'

/**
 * Cliente com a chave service_role: ignora o RLS e tem acesso total.
 * NUNCA importe este arquivo em Client Components. Use somente em Server Actions
 * e Server Components, SEMPRE depois de verificar que quem chamou é o super-admin.
 */
export function createAdminClient() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!chave) {
    throw new Error('Configure SUPABASE_SERVICE_ROLE_KEY (variável de ambiente, nunca no código)')
  }

  return createClient(SUPABASE_URL, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
