import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import { UUID_REGEX } from '@/lib/mascaras'
import type { AcoesLoja, Categoria, LojaAdmin, Produto } from '@/types'
import {
  alternarDisponibilidadeAdmin,
  atualizarLojaAdmin,
  criarCategoriaAdmin,
  descartarFotoAdmin,
  enviarFotoAdmin,
  excluirCategoriaAdmin,
  excluirProdutoAdmin,
  renomearCategoriaAdmin,
  salvarProdutoAdmin,
} from '@/app/super-admin/actions'
import CabecalhoSuperAdmin from '@/components/super-admin/CabecalhoSuperAdmin'
import AssinaturaLojaBotao from '@/components/super-admin/AssinaturaLojaBotao'
import CobrancaLojaForm from '@/components/super-admin/CobrancaLojaForm'
import LinkCardapio from '@/components/admin/LinkCardapio'
import ConfigLojaForm from '@/components/admin/ConfigLojaForm'
import CategoriasSection from '@/components/admin/CategoriasSection'
import ProdutosSection from '@/components/admin/ProdutosSection'

export const metadata: Metadata = { title: 'Montar cardápio | Super admin' }
export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function LojaSuperAdminPage({ params }: PageProps) {
  const { id } = await params

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')
  if (!usuarioEhSuperAdmin(user)) redirect('/admin')
  if (!UUID_REGEX.test(id)) notFound()

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return (
      <main className="mx-auto max-w-lg bg-stone-950 px-5 py-24 text-center text-stone-100">
        <h1 className="font-serif text-2xl font-bold text-stone-50">Falta uma configuração</h1>
        <p className="mt-3 leading-relaxed text-stone-400">
          Cadastre a variável <code className="text-amber-400">SUPABASE_SERVICE_ROLE_KEY</code> na Vercel
          (Settings, Environment Variables) e faça um novo deploy.
        </p>
      </main>
    )
  }

  const db = createAdminClient()

  const { data: loja } = await db
    .from('lojas')
    .select(
      'id, owner_id, nome, slug, whatsapp, taxa_entrega, aberta, assinatura_ativa, created_at, proximo_vencimento, link_pagamento, cliente_cobranca_id, assinatura_externa_id'
    )
    .eq('id', id)
    .maybeSingle()

  if (!loja) notFound()

  const [categoriasRes, produtosRes, donoRes] = await Promise.all([
    db
      .from('categorias')
      .select('id, nome, ordem')
      .eq('loja_id', id)
      .order('ordem', { ascending: true })
      .order('nome', { ascending: true }),
    db
      .from('produtos')
      .select('id, categoria_id, nome, descricao, preco, imagem_url, disponivel, ordem')
      .eq('loja_id', id)
      .order('ordem', { ascending: true })
      .order('nome', { ascending: true }),
    db.auth.admin.getUserById(loja.owner_id),
  ])

  const categorias: Categoria[] = categoriasRes.data ?? []
  const produtos: Produto[] = (produtosRes.data ?? []).map((p: Produto) => ({
    ...p,
    preco: Number(p.preco),
  }))

  const qtdProdutos: Record<string, number> = {}
  for (const p of produtos) qtdProdutos[p.categoria_id] = (qtdProdutos[p.categoria_id] ?? 0) + 1

  const lojaAdmin: LojaAdmin = {
    id: loja.id,
    nome: loja.nome,
    slug: loja.slug,
    whatsapp: loja.whatsapp,
    taxa_entrega: Number(loja.taxa_entrega),
    aberta: loja.aberta,
    assinatura_ativa: loja.assinatura_ativa,
    created_at: loja.created_at,
  }

  const emailDono = donoRes.data?.user?.email ?? ''

  // Mesmas ações do painel do dono, só que "amarradas" a esta loja e executadas como super-admin
  const acoes: AcoesLoja = {
    atualizarLoja: atualizarLojaAdmin.bind(null, id),
    criarCategoria: criarCategoriaAdmin.bind(null, id),
    renomearCategoria: renomearCategoriaAdmin.bind(null, id),
    excluirCategoria: excluirCategoriaAdmin.bind(null, id),
    salvarProduto: salvarProdutoAdmin.bind(null, id),
    alternarDisponibilidade: alternarDisponibilidadeAdmin.bind(null, id),
    excluirProduto: excluirProdutoAdmin.bind(null, id),
    enviarFoto: enviarFotoAdmin.bind(null, id),
    descartarFoto: descartarFotoAdmin.bind(null, id),
  }

  return (
    <div className="min-h-dvh bg-stone-950 text-stone-100">
      <CabecalhoSuperAdmin voltarHref="/super-admin" voltarRotulo="Todas as lojas" />

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="truncate font-serif text-3xl font-bold text-stone-50">{loja.nome}</h1>
            <p className="mt-1 text-stone-400">
              Montando o cardápio como super-admin
              {emailDono && (
                <>
                  . Dono: <span className="text-stone-300">{emailDono}</span>
                </>
              )}
            </p>
          </div>
          <AssinaturaLojaBotao lojaId={loja.id} ativa={loja.assinatura_ativa} />
        </div>

        <LinkCardapio slug={loja.slug} />
        <ConfigLojaForm key={`${loja.nome}|${loja.slug}`} loja={lojaAdmin} acoes={acoes} avancado />
        <CobrancaLojaForm
          // key reinicia os campos se o vencimento mudar por fora (ex: pelo webhook de pagamento)
          key={`${loja.proximo_vencimento ?? ''}|${loja.link_pagamento ?? ''}|${loja.cliente_cobranca_id ?? ''}|${loja.assinatura_externa_id ?? ''}`}
          lojaId={loja.id}
          nomeLoja={loja.nome}
          whatsappLoja={loja.whatsapp}
          inicial={{
            proximo_vencimento: loja.proximo_vencimento ?? '',
            link_pagamento: loja.link_pagamento ?? '',
            cliente_cobranca_id: loja.cliente_cobranca_id ?? '',
            assinatura_externa_id: loja.assinatura_externa_id ?? '',
          }}
        />
        <CategoriasSection categorias={categorias} qtdProdutos={qtdProdutos} acoes={acoes} />
        <ProdutosSection lojaId={loja.id} categorias={categorias} produtos={produtos} acoes={acoes} />
      </main>
    </div>
  )
}
