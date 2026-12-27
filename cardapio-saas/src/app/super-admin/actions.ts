'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import { SLUG_REGEX, UUID_REGEX, removerDDI, soDigitos, whatsappValido } from '@/lib/mascaras'
import { dataIsoValida } from '@/lib/cobranca'
import {
  alternarDisponibilidadeCom,
  atualizarLojaCom,
  criarCategoriaCom,
  descartarFotoCom,
  enviarFotoCom,
  excluirCategoriaCom,
  excluirProdutoCom,
  renomearCategoriaCom,
  salvarProdutoCom,
} from '@/lib/loja-servico'
import type {
  DadosCobranca,
  DadosLojaEditaveis,
  NovaLojaInput,
  ProdutoInput,
  ResultadoAcao,
  ResultadoCriarLoja,
  ResultadoFoto,
} from '@/types'

type ContextoSuper = { ok: false; erro: string } | { ok: true; db: SupabaseClient }

/**
 * Porta de entrada de TODA action deste arquivo. O middleware não protege Server Actions,
 * então a checagem de super-admin é refeita aqui, a cada chamada, no servidor.
 * Só depois disso é criado o cliente service_role (que ignora o RLS e tem acesso total).
 */
async function contextoSuperAdmin(lojaId?: string): Promise<ContextoSuper> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!usuarioEhSuperAdmin(user)) return { ok: false, erro: 'Acesso negado.' }

  if (lojaId !== undefined && (typeof lojaId !== 'string' || !UUID_REGEX.test(lojaId))) {
    return { ok: false, erro: 'Loja inválida.' }
  }

  try {
    return { ok: true, db: createAdminClient() }
  } catch {
    return { ok: false, erro: 'Falta configurar a variável SUPABASE_SERVICE_ROLE_KEY na Vercel.' }
  }
}

function atualizarTelas(lojaId: string, resultado: ResultadoAcao): ResultadoAcao {
  if (resultado.ok) {
    revalidatePath(`/super-admin/lojas/${lojaId}`)
    revalidatePath('/super-admin')
  }
  return resultado
}

// ------------------------------------------------------------ ASSINATURA

/** Ativa ou bloqueia a assinatura de qualquer loja. */
export async function alternarAssinatura(lojaId: string, ativa: boolean): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  if (typeof ativa !== 'boolean') return { ok: false, erro: 'Dados inválidos.' }

  const { data, error } = await ctx.db
    .from('lojas')
    .update({ assinatura_ativa: ativa })
    .eq('id', lojaId)
    .select('id')

  if (error) {
    console.error('alternarAssinatura', error)
    return { ok: false, erro: 'Não foi possível atualizar a assinatura.' }
  }
  if (!data?.length) return { ok: false, erro: 'Loja não encontrada.' }

  return atualizarTelas(lojaId, { ok: true })
}

// ------------------------------------------------------ CRIAR LOJA + DONO

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Cria o usuário do dono (já com e-mail confirmado) e a loja dele.
 * O trigger on_auth_user_created cria a loja sozinho a partir de user_metadata; depois disso o
 * upsert por owner_id garante que existe EXATAMENTE uma loja com os dados informados
 * (atualiza a que o trigger criou ou cria uma, se o trigger não rodou), sem duplicar.
 */
export async function criarLojaComDono(entrada: NovaLojaInput): Promise<ResultadoCriarLoja> {
  const ctx = await contextoSuperAdmin()
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  const { db } = ctx

  const nome = String(entrada?.nome ?? '').trim()
  const slug = String(entrada?.slug ?? '').trim().toLowerCase()
  const local = removerDDI(soDigitos(String(entrada?.whatsapp ?? '')))
  const taxa = Math.round(Number(entrada?.taxa_entrega) * 100) / 100
  const email = String(entrada?.email ?? '').trim().toLowerCase()
  const senha = String(entrada?.senha ?? '')

  if (nome.length < 2 || nome.length > 80) return { ok: false, erro: 'O nome deve ter de 2 a 80 caracteres.' }
  if (slug.length < 3 || slug.length > 60 || !SLUG_REGEX.test(slug)) {
    return { ok: false, erro: 'Endereço inválido. Use de 3 a 60 letras minúsculas, números e hífens.' }
  }
  if (!whatsappValido(local)) return { ok: false, erro: 'WhatsApp inválido. Informe o DDD e o número.' }
  if (!Number.isFinite(taxa) || taxa < 0 || taxa > 9999) {
    return { ok: false, erro: 'Informe uma taxa de entrega entre 0 e 9.999.' }
  }
  if (!EMAIL_REGEX.test(email)) return { ok: false, erro: 'Informe um e-mail válido para o dono.' }
  if (senha.length < 8 || senha.length > 72) {
    return { ok: false, erro: 'A senha inicial deve ter de 8 a 72 caracteres.' }
  }

  // Endereço já usado? (checagem antes de criar o usuário, para não deixar usuário órfão)
  const { data: existente } = await db.from('lojas').select('id').eq('slug', slug).maybeSingle()
  if (existente) return { ok: false, erro: 'Esse endereço já está em uso por outra loja.' }

  const { data: criado, error: erroUsuario } = await db.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome, slug, whatsapp: local, taxa_entrega: taxa },
  })

  if (erroUsuario || !criado?.user) {
    const codigo = (erroUsuario as { code?: string } | null)?.code
    const mensagem = erroUsuario?.message ?? ''
    if (codigo === 'email_exists' || /already|registered/i.test(mensagem)) {
      return { ok: false, erro: 'Este e-mail já tem cadastro.' }
    }
    if (codigo === 'weak_password' || /password/i.test(mensagem)) {
      return { ok: false, erro: 'Senha muito fraca. Misture letras e números.' }
    }
    console.error('criarLojaComDono/createUser', erroUsuario)
    return { ok: false, erro: 'Não foi possível criar o usuário. O endereço pode ter acabado de ser usado.' }
  }

  const donoId = criado.user.id

  const { data: loja, error: erroLoja } = await db
    .from('lojas')
    .upsert(
      { owner_id: donoId, nome, slug, whatsapp: `55${local}`, taxa_entrega: taxa },
      { onConflict: 'owner_id' }
    )
    .select('id')
    .single()

  if (erroLoja || !loja) {
    console.error('criarLojaComDono/upsert', erroLoja)
    // Desfaz: sem loja não faz sentido manter o usuário recém-criado
    await db.auth.admin.deleteUser(donoId)
    return { ok: false, erro: 'Não foi possível criar a loja. Nada foi salvo, tente novamente.' }
  }

  revalidatePath('/super-admin')
  return { ok: true, lojaId: loja.id as string }
}

// ------------------------------------------------- EDITAR LOJA E CARDÁPIO

export async function atualizarLojaAdmin(lojaId: string, entrada: DadosLojaEditaveis): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTelas(lojaId, await atualizarLojaCom(ctx.db, lojaId, entrada))
}

export async function criarCategoriaAdmin(lojaId: string, nome: string): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTelas(lojaId, await criarCategoriaCom(ctx.db, lojaId, nome))
}

export async function renomearCategoriaAdmin(lojaId: string, id: string, nome: string): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTelas(lojaId, await renomearCategoriaCom(ctx.db, lojaId, id, nome))
}

export async function excluirCategoriaAdmin(lojaId: string, id: string): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTelas(lojaId, await excluirCategoriaCom(ctx.db, lojaId, id))
}

export async function salvarProdutoAdmin(lojaId: string, entrada: ProdutoInput): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTelas(lojaId, await salvarProdutoCom(ctx.db, lojaId, entrada))
}

export async function alternarDisponibilidadeAdmin(
  lojaId: string,
  id: string,
  disponivel: boolean
): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTelas(lojaId, await alternarDisponibilidadeCom(ctx.db, lojaId, id, disponivel))
}

export async function excluirProdutoAdmin(lojaId: string, id: string): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return atualizarTelas(lojaId, await excluirProdutoCom(ctx.db, lojaId, id))
}

// ---------------------------------------------------------------- FOTOS

export async function enviarFotoAdmin(lojaId: string, formData: FormData): Promise<ResultadoFoto> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return enviarFotoCom(ctx.db, lojaId, formData)
}

export async function descartarFotoAdmin(lojaId: string, caminho: string): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }
  return descartarFotoCom(ctx.db, lojaId, caminho)
}

// ------------------------------------------------------------- COBRANÇA

const ID_COBRANCA_REGEX = /^[A-Za-z0-9_.-]{3,100}$/

/**
 * Salva vencimento, link de pagamento e IDs do Asaas da loja. Estas colunas só o service_role altera
 * (o dono da loja não tem permissão de escrita nelas). Texto vazio limpa o campo.
 */
export async function salvarCobrancaAdmin(lojaId: string, entrada: DadosCobranca): Promise<ResultadoAcao> {
  const ctx = await contextoSuperAdmin(lojaId)
  if (!ctx.ok) return { ok: false, erro: ctx.erro }

  const vencimento = String(entrada?.proximo_vencimento ?? '').trim()
  const link = String(entrada?.link_pagamento ?? '').trim()
  const clienteId = String(entrada?.cliente_cobranca_id ?? '').trim()
  const assinaturaId = String(entrada?.assinatura_externa_id ?? '').trim()

  if (vencimento && !dataIsoValida(vencimento)) return { ok: false, erro: 'Data de vencimento inválida.' }

  if (link) {
    let valido = link.length <= 2000
    try {
      const url = new URL(link)
      valido = valido && (url.protocol === 'https:' || url.protocol === 'http:')
    } catch {
      valido = false
    }
    if (!valido) return { ok: false, erro: 'O link de pagamento deve começar com https://' }
  }

  if (clienteId && !ID_COBRANCA_REGEX.test(clienteId)) {
    return { ok: false, erro: 'ID do cliente inválido. Use só letras, números, _ e - (ex: cus_000005219613).' }
  }
  if (assinaturaId && !ID_COBRANCA_REGEX.test(assinaturaId)) {
    return { ok: false, erro: 'ID da assinatura inválido. Use só letras, números, _ e - (ex: sub_abc123).' }
  }

  const { data, error } = await ctx.db
    .from('lojas')
    .update({
      proximo_vencimento: vencimento || null,
      link_pagamento: link || null,
      cliente_cobranca_id: clienteId || null,
      assinatura_externa_id: assinaturaId || null,
    })
    .eq('id', lojaId)
    .select('id')

  if (error?.code === '23505') {
    return { ok: false, erro: 'Esse ID de cobrança já está vinculado a outra loja.' }
  }
  if (error || !data?.length) {
    console.error('salvarCobrancaAdmin', error)
    return { ok: false, erro: 'Não foi possível salvar a cobrança. Tente novamente.' }
  }

  return atualizarTelas(lojaId, { ok: true })
}
