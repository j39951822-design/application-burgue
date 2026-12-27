import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContextoAdmin } from '@/lib/contexto-admin'
import type { AcoesLoja, Categoria, Produto } from '@/types'
import {
  alternarDisponibilidade,
  atualizarLoja,
  criarCategoria,
  excluirCategoria,
  excluirProduto,
  renomearCategoria,
  salvarProduto,
} from '@/app/admin/actions'
import LinkCardapio from '@/components/admin/LinkCardapio'
import ConfigLojaForm from '@/components/admin/ConfigLojaForm'
import CategoriasSection from '@/components/admin/CategoriasSection'
import ProdutosSection from '@/components/admin/ProdutosSection'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const { user, loja } = await getContextoAdmin()

  if (!user) redirect('/login')
  // O layout mostra a tela de renovação/sem loja; aqui só evitamos buscar dados à toa
  if (!loja || !loja.assinatura_ativa) return null

  const supabase = await createClient()

  const [categoriasRes, produtosRes] = await Promise.all([
    supabase
      .from('categorias')
      .select('id, nome, ordem')
      .eq('loja_id', loja.id)
      .order('ordem', { ascending: true })
      .order('nome', { ascending: true }),
    supabase
      .from('produtos')
      .select('id, categoria_id, nome, descricao, preco, imagem_url, disponivel, ordem')
      .eq('loja_id', loja.id)
      .order('ordem', { ascending: true })
      .order('nome', { ascending: true }),
  ])

  const categorias: Categoria[] = categoriasRes.data ?? []
  const produtos: Produto[] = (produtosRes.data ?? []).map((p: Produto) => ({
    ...p,
    preco: Number(p.preco),
  }))

  const qtdProdutos: Record<string, number> = {}
  for (const p of produtos) qtdProdutos[p.categoria_id] = (qtdProdutos[p.categoria_id] ?? 0) + 1

  const acoes: AcoesLoja = {
    atualizarLoja,
    criarCategoria,
    renomearCategoria,
    excluirCategoria,
    salvarProduto,
    alternarDisponibilidade,
    excluirProduto,
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-5 py-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-stone-50">Painel da loja</h1>
        <p className="mt-1 text-stone-400">Gerencie o cardápio que seus clientes veem.</p>
      </div>

      <LinkCardapio slug={loja.slug} />
      <ConfigLojaForm loja={loja} acoes={acoes} />
      <CategoriasSection categorias={categorias} qtdProdutos={qtdProdutos} acoes={acoes} />
      <ProdutosSection lojaId={loja.id} categorias={categorias} produtos={produtos} acoes={acoes} />
    </main>
  )
}
