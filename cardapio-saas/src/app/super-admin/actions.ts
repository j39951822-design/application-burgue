'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import type { ResultadoAcao } from '@/types'

/**
 * Ativa ou bloqueia a assinatura de qualquer loja.
 * O middleware NÃO protege Server Actions, por isso a checagem de super-admin é refeita aqui.
 */
export async function alternarAssinatura(lojaId: string, ativa: boolean): Promise<ResultadoAcao> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!usuarioEhSuperAdmin(user)) return { ok: false, erro: 'Acesso negado.' }
  if (typeof lojaId !== 'string' || !lojaId || typeof ativa !== 'boolean') {
    return { ok: false, erro: 'Dados inválidos.' }
  }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('lojas')
    .update({ assinatura_ativa: ativa })
    .eq('id', lojaId)
    .select('id')

  if (error) {
    console.error('alternarAssinatura', error)
    return { ok: false, erro: 'Não foi possível atualizar a assinatura.' }
  }
  if (!data?.length) return { ok: false, erro: 'Loja não encontrada.' }

  revalidatePath('/super-admin')
  return { ok: true }
}
