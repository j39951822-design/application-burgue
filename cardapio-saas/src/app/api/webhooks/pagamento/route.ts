import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { decidirWebhook, hojeSaoPaulo, type LojaCobranca } from '@/lib/cobranca'

/**
 * Webhook do Asaas (https://SEU-DOMINIO/api/webhooks/pagamento).
 * Eventos usados: PAYMENT_RECEIVED e PAYMENT_CONFIRMED (ativa e avança o vencimento) e
 * PAYMENT_OVERDUE (bloqueia só depois da tolerância). A regra de decisão fica em lib/cobranca.ts.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ID_REGEX = /^[A-Za-z0-9_.-]{3,100}$/

interface CorpoAsaas {
  event?: unknown
  payment?: {
    customer?: unknown
    subscription?: unknown
    dueDate?: unknown
  } | null
}

const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** Compara o token em tempo constante. Sem a variável configurada, nada é aceito. */
function tokenValido(recebido: string | null): boolean {
  const esperado = process.env.ASAAS_WEBHOOK_TOKEN
  if (!esperado || !recebido) return false

  const a = Buffer.from(recebido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

async function buscarLojaPor(
  db: SupabaseClient,
  coluna: 'assinatura_externa_id' | 'cliente_cobranca_id',
  valor: string | null
): Promise<LojaCobranca | null> {
  if (!valor || !ID_REGEX.test(valor)) return null

  const { data, error } = await db
    .from('lojas')
    .select('id, assinatura_ativa, proximo_vencimento')
    .eq(coluna, valor)
    .maybeSingle()

  if (error) throw error
  return (data as LojaCobranca | null) ?? null
}

export async function POST(request: Request) {
  if (!tokenValido(request.headers.get('asaas-access-token'))) {
    return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 })
  }

  let corpo: CorpoAsaas
  try {
    corpo = (await request.json()) as CorpoAsaas
  } catch {
    return NextResponse.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const evento = texto(corpo?.event) ?? ''
  const assinaturaId = texto(corpo?.payment?.subscription)
  const clienteId = texto(corpo?.payment?.customer)
  const dueDate = texto(corpo?.payment?.dueDate)

  try {
    const db = createAdminClient()

    // Primeiro pela assinatura, depois pelo cliente
    const loja =
      (await buscarLojaPor(db, 'assinatura_externa_id', assinaturaId)) ??
      (await buscarLojaPor(db, 'cliente_cobranca_id', clienteId))

    // Responde 200 mesmo sem loja/ação: com erro o Asaas reenvia e pode pausar a fila de webhooks
    if (!loja) {
      console.warn('[webhook pagamento] loja não encontrada', { evento, assinaturaId, clienteId })
      return NextResponse.json({ ok: true, ignorado: 'loja não encontrada' })
    }

    const decisao = decidirWebhook(evento, loja, dueDate, hojeSaoPaulo())

    if (decisao.acao === 'ignorar') {
      console.log('[webhook pagamento] ignorado', { evento, loja: loja.id, motivo: decisao.motivo })
      return NextResponse.json({ ok: true, ignorado: decisao.motivo })
    }

    const mudancas =
      decisao.acao === 'ativar'
        ? { assinatura_ativa: true, proximo_vencimento: decisao.proximo_vencimento }
        : { assinatura_ativa: false }

    const { error } = await db.from('lojas').update(mudancas).eq('id', loja.id)
    if (error) throw error

    console.log('[webhook pagamento] aplicado', { evento, loja: loja.id, ...mudancas })
    return NextResponse.json({ ok: true, acao: decisao.acao, ...mudancas })
  } catch (erro) {
    // 500 faz o Asaas tentar de novo mais tarde
    console.error('[webhook pagamento] erro', erro)
    return NextResponse.json({ erro: 'Erro ao processar o evento.' }, { status: 500 })
  }
}
