import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { LojaAdmin } from '@/types'

/**
 * Busca o usuário logado e a loja dele. O React.cache evita repetir a consulta
 * quando o layout e a página pedem a mesma coisa na mesma requisição.
 */
export const getContextoAdmin = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { user: null, loja: null as LojaAdmin | null }

  const { data } = await supabase
    .from('lojas')
    .select('id, nome, slug, whatsapp, taxa_entrega, aberta, assinatura_ativa, created_at')
    .eq('owner_id', user.id)
    .maybeSingle()

  const loja: LojaAdmin | null = data
    ? { ...data, taxa_entrega: Number(data.taxa_entrega) }
    : null

  return { user, loja }
})
