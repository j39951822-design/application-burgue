'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { removerDDI, soDigitos, whatsappValido } from '@/lib/mascaras'
import type { ProdutoInput, ResultadoAcao } from '@/types'

const falha = (erro: string): ResultadoAcao => ({ ok: false, erro })
const ERRO_GENERICO = 'Não foi possível salvar agora. Tente novamente.'

type Supabase = Awaited<ReturnType<typeof createClient>>

const MARCADOR_BUCKET = '/storage/v1/object/public/produtos/'

/**
 * Se a URL for de uma foto do NOSSO bucket e estiver na pasta desta loja, devolve o caminho
 * dentro do bucket. Qualquer outra URL (externa, de outra loja) devolve null e nunca é apagada.
 */
function caminhoNoBucket(url: string | null | undefined, lojaId: string): string | null {
  if (!url) return null
  const i = url.indexOf(MARCADOR_BUCKET)
  if (i === -1) return null

  let caminho: string
  try {
    caminho = decodeURIComponent(url.slice(i + MARCADOR_BUCKET.length).split('?')[0])
  } catch {
    return null
  }

  if (!caminho.startsWith(`${lojaId}/`) || caminho.includes('..')) return null
  return caminho
}

/** Limpeza "melhor esforço": se falhar, só registra o erro (a foto sobra, mas nada quebra). */
async function removerFotos(supabase: Supabase, lojaId: string, urls: (string | null)[]) {
  const caminhos = urls
    .map((u) => caminhoNoBucket(u, lojaId))
    .filter((c): c is string => c !== null)
  if (caminhos.length === 0) return

  const { error } = await supabase.storage.from('produtos').remove(caminhos)
  if (error) console.error('removerFotos', error)
}

/**
 * Toda action começa aqui: confirma o login, descobre a loja DO USUÁRIO no servidor
 * (nunca confia em loja_id vindo do navegador) e exige assinatura ativa.
 * O RLS do banco é a segunda barreira.
 */
type ContextoDono =
  | { ok: false; erro: string }
  | { ok: true; supabase: Supabase; lojaId: string }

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

// ---------------------------------------------------------------- LOJA

export async function atualizarLoja(entrada: {
  aberta?: boolean
  taxa_entrega?: number
  whatsapp?: string
}): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return falha(ctx.erro)

  const mudancas: Record<string, boolean | number | string> = {}

  if (entrada.aberta !== undefined) {
    if (typeof entrada.aberta !== 'boolean') return falha('Valor inválido para o status da loja.')
    mudancas.aberta = entrada.aberta
  }

  if (entrada.taxa_entrega !== undefined) {
    const taxa = Number(entrada.taxa_entrega)
    if (!Number.isFinite(taxa) || taxa < 0 || taxa > 9999) {
      return falha('Informe uma taxa de entrega entre 0 e 9.999.')
    }
    mudancas.taxa_entrega = Math.round(taxa * 100) / 100
  }

  if (entrada.whatsapp !== undefined) {
    const local = removerDDI(soDigitos(String(entrada.whatsapp)))
    if (!whatsappValido(local)) return falha('WhatsApp inválido. Informe o DDD e o número.')
    mudancas.whatsapp = `55${local}`
  }

  if (Object.keys(mudancas).length === 0) return { ok: true }

  const { data, error } = await ctx.supabase
    .from('lojas')
    .update(mudancas)
    .eq('id', ctx.lojaId)
    .select('id')

  if (error || !data?.length) {
    console.error('atualizarLoja', error)
    return falha(ERRO_GENERICO)
  }

  revalidatePath('/admin')
  return { ok: true }
}

// ---------------------------------------------------------- CATEGORIAS

function nomeCategoriaValido(nome: unknown): string | null {
  if (typeof nome !== 'string') return null
  const limpo = nome.trim()
  return limpo.length >= 1 && limpo.length <= 60 ? limpo : null
}

export async function criarCategoria(nome: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return falha(ctx.erro)

  const nomeLimpo = nomeCategoriaValido(nome)
  if (!nomeLimpo) return falha('Informe um nome de até 60 caracteres.')

  const { data: ultima } = await ctx.supabase
    .from('categorias')
    .select('ordem')
    .eq('loja_id', ctx.lojaId)
    .order('ordem', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { error } = await ctx.supabase
    .from('categorias')
    .insert({ loja_id: ctx.lojaId, nome: nomeLimpo, ordem: (ultima?.ordem ?? -1) + 1 })

  if (error) {
    console.error('criarCategoria', error)
    return falha(ERRO_GENERICO)
  }

  revalidatePath('/admin')
  return { ok: true }
}

export async function renomearCategoria(id: string, nome: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return falha(ctx.erro)

  const nomeLimpo = nomeCategoriaValido(nome)
  if (!nomeLimpo) return falha('Informe um nome de até 60 caracteres.')

  const { data, error } = await ctx.supabase
    .from('categorias')
    .update({ nome: nomeLimpo })
    .eq('id', id)
    .eq('loja_id', ctx.lojaId)
    .select('id')

  if (error || !data?.length) {
    console.error('renomearCategoria', error)
    return falha(ERRO_GENERICO)
  }

  revalidatePath('/admin')
  return { ok: true }
}

/** Atenção: os produtos da categoria são apagados junto (ON DELETE CASCADE). */
export async function excluirCategoria(id: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return falha(ctx.erro)

  // Guarda as fotos dos produtos que serão apagados em cascata
  const { data: afetados } = await ctx.supabase
    .from('produtos')
    .select('imagem_url')
    .eq('categoria_id', id)
    .eq('loja_id', ctx.lojaId)

  const { error } = await ctx.supabase
    .from('categorias')
    .delete()
    .eq('id', id)
    .eq('loja_id', ctx.lojaId)

  if (error) {
    console.error('excluirCategoria', error)
    return falha('Não foi possível excluir a categoria.')
  }

  await removerFotos(ctx.supabase, ctx.lojaId, (afetados ?? []).map((p: { imagem_url: string | null }) => p.imagem_url))

  revalidatePath('/admin')
  return { ok: true }
}

// ------------------------------------------------------------ PRODUTOS

export async function salvarProduto(entrada: ProdutoInput): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return falha(ctx.erro)

  const nome = String(entrada.nome ?? '').trim()
  const descricao = String(entrada.descricao ?? '').trim()
  const imagem = String(entrada.imagem_url ?? '').trim()
  const preco = Number(entrada.preco)

  if (nome.length < 1 || nome.length > 100) return falha('O nome deve ter de 1 a 100 caracteres.')
  if (descricao.length > 500) return falha('A descrição pode ter no máximo 500 caracteres.')
  if (!Number.isFinite(preco) || preco < 0 || preco > 99999.99) {
    return falha('Informe um preço válido.')
  }
  if (imagem && (!/^https?:\/\//i.test(imagem) || imagem.length > 2000)) {
    return falha('A URL da imagem deve começar com http:// ou https://')
  }
  if (typeof entrada.categoria_id !== 'string' || !entrada.categoria_id) {
    return falha('Escolha uma categoria.')
  }

  const dados = {
    categoria_id: entrada.categoria_id,
    nome,
    descricao: descricao || null,
    preco: Math.round(preco * 100) / 100,
    imagem_url: imagem || null,
    disponivel: Boolean(entrada.disponivel),
  }

  if (entrada.id) {
    const { data: anterior } = await ctx.supabase
      .from('produtos')
      .select('imagem_url')
      .eq('id', entrada.id)
      .eq('loja_id', ctx.lojaId)
      .maybeSingle()

    const { data, error } = await ctx.supabase
      .from('produtos')
      .update(dados)
      .eq('id', entrada.id)
      .eq('loja_id', ctx.lojaId)
      .select('id')

    if (error?.code === '23503') return falha('Categoria inválida.')
    if (error || !data?.length) {
      console.error('salvarProduto/update', error)
      return falha(ERRO_GENERICO)
    }

    // Trocou ou removeu a foto: apaga a antiga do Storage
    if (anterior?.imagem_url && anterior.imagem_url !== dados.imagem_url) {
      await removerFotos(ctx.supabase, ctx.lojaId, [anterior.imagem_url])
    }
  } else {
    const { data: ultimo } = await ctx.supabase
      .from('produtos')
      .select('ordem')
      .eq('loja_id', ctx.lojaId)
      .order('ordem', { ascending: false })
      .limit(1)
      .maybeSingle()

    const { error } = await ctx.supabase
      .from('produtos')
      .insert({ ...dados, loja_id: ctx.lojaId, ordem: (ultimo?.ordem ?? -1) + 1 })

    if (error?.code === '23503') return falha('Categoria inválida.')
    if (error) {
      console.error('salvarProduto/insert', error)
      return falha(ERRO_GENERICO)
    }
  }

  revalidatePath('/admin')
  return { ok: true }
}

export async function alternarDisponibilidade(
  id: string,
  disponivel: boolean
): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return falha(ctx.erro)

  const { data, error } = await ctx.supabase
    .from('produtos')
    .update({ disponivel: Boolean(disponivel) })
    .eq('id', id)
    .eq('loja_id', ctx.lojaId)
    .select('id')

  if (error || !data?.length) {
    console.error('alternarDisponibilidade', error)
    return falha(ERRO_GENERICO)
  }

  revalidatePath('/admin')
  return { ok: true }
}

export async function excluirProduto(id: string): Promise<ResultadoAcao> {
  const ctx = await contextoDoDono()
  if (!ctx.ok) return falha(ctx.erro)

  const { data: produto } = await ctx.supabase
    .from('produtos')
    .select('imagem_url')
    .eq('id', id)
    .eq('loja_id', ctx.lojaId)
    .maybeSingle()

  const { error } = await ctx.supabase
    .from('produtos')
    .delete()
    .eq('id', id)
    .eq('loja_id', ctx.lojaId)

  if (error) {
    console.error('excluirProduto', error)
    return falha('Não foi possível excluir o produto.')
  }

  await removerFotos(ctx.supabase, ctx.lojaId, [produto?.imagem_url ?? null])

  revalidatePath('/admin')
  return { ok: true }
}
