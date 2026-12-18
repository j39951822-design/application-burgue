import 'server-only'
import { createClient } from '@supabase/supabase-js'

/**
 * Cliente com a chave service_role: ignora o RLS e tem acesso total.
 * NUNCA importe este arquivo em Client Components. Use somente em Server Actions
 * e Server Components, SEMPRE depois de verificar que quem chamou é o super-admin.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !chave) {
    throw new Error('Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local')
  }

  return createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
