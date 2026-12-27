'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import {
  alternarDisponibilidadeCom,
  atualizarLojaCom,
  criarCategoriaCom,
  excluirCategoriaCom,
  excluirProdutoCom,
  renomearCategoriaCom,
  salvarProdutoCom,
} from '@/lib/loja-servico'
import type { DadosLojaEditaveis, ProdutoInput, ResultadoAcao } from '@/types'

type Supabase = Awaited<ReturnType<typeof createClient>>

type ContextoDono =
  | { ok: false; erro: string }
  | { ok: true; supabase: Supabase; lojaId: string }

/**
 * Toda action começa aqui: confirma o login, descobre a loja DO USUÁRIO no servidor
 * (nunca confia em loja_id vindo do navegador) e exige assinatura ativa.
 * O RLS do banco é a segunda barreira.
 */
async function contextoDoDono(): Promise<ContextoDono> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { ok: false, erro: 'Sua sessão expirou. Entre novamente.' }

  const { data: loja } = await supabase
    .from('lojas')
    .select('id, assinatura_ativa')
    .eq('owner_id', user.id)
    .maybeSingle()

  if (!loja) return { ok: false, erro: 'Loja não encontrada para esta conta.' }
  if (!loja.assinatura_ativa) {
    return { ok: false, erro: 'Assinatura inativa. Fale com o suporte para renovar.' }
  }

  return { ok: true, supabase, lojaId: loja.id as string }
}

function atualizarTela(resultado: ResultadoAcao): ResultadoAcao {
  if (resultado.ok) revalidatePath('/admin')
  return resultado
}

export async function atualizarLoja(entrada: DadosLojaEditaveis): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }

  // O dono só pode mudar estes três campos (nome e endereço ficam com o super-admin)
  return atualizarTela(
    await atualizarLojaCom(ctx.supabase, ctx.lojaId, {
      aberta: entrada.aberta,
      taxa_entrega: entrada.taxa_entrega,
      whatsapp: entrada.whatsapp,
    })
  )
}

export async function criarCategoria(nome: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTela(await criarCategoriaCom(ctx.supabase, ctx.lojaId, nome))
}

export async function renomearCategoria(id: string, nome: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTela(await renomearCategoriaCom(ctx.supabase, ctx.lojaId, id, nome))
}

export async function excluirCategoria(id: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTela(await excluirCategoriaCom(ctx.supabase, ctx.lojaId, id))
}

export async function salvarProduto(entrada: ProdutoInput): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTela(await salvarProdutoCom(ctx.supabase, ctx.lojaId, entrada))
}

export async function alternarDisponibilidade(id: string, disponivel: boolean): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTela(await alternarDisponibilidadeCom(ctx.supabase, ctx.lojaId, id, disponivel))
}

export async function excluirProduto(id: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTela(await excluirProdutoCom(ctx.supabase, ctx.lojaId, id))
}
