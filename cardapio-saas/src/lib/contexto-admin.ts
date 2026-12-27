import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Cobranca, LojaAdmin } from '@/types'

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

/**
 * Vencimento e link de pagamento do dono logado. Essas colunas não são legíveis diretamente pelo
 * papel authenticated (para um lojista nunca ver a cobrança de outro): vêm da função minha_cobranca().
 * Se falhar, devolve null e o painel simplesmente não mostra a faixa.
 */
export const getCobrancaDoDono = cache(async (): Promise<Cobranca | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('minha_cobranca')

  if (error) {
    console.error('minha_cobranca', error)
    return null
  }

  const linha = (data as { proximo_vencimento: string | null; link_pagamento: string | null }[] | null)?.[0]
  if (!linha) return null

  return {
    proximo_vencimento: linha.proximo_vencimento ?? null,
    link_pagamento: linha.link_pagamento ?? null,
  }
})
