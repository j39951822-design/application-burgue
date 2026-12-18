import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { supabasePublic } from '@/lib/supabase/public'
import type { Categoria, Loja, Produto } from '@/types'
import Cardapio from '@/components/cardapio/Cardapio'
import CardapioIndisponivel from '@/components/cardapio/CardapioIndisponivel'

// Status aberto/fechado, esgotado e assinatura precisam estar sempre atualizados
export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ slug: string }>
}

type ResultadoLoja =
  | { status: 'ativa'; loja: Loja }
  | { status: 'suspensa'; nome: string; whatsapp: string }
  | { status: 'inexistente' }

/**
 * 1) O papel "anon" só enxerga lojas com assinatura ativa (RLS).
 * 2) Se não achou, a função loja_suspensa_por_slug diz se a loja existe mas está suspensa
 *    (devolve só nome e WhatsApp). Se nem ela achar, a loja não existe de verdade.
 * O cache() evita repetir as consultas entre generateMetadata e a página.
 */
const buscarLoja = cache(async (slug: string): Promise<ResultadoLoja> => {
  const slugNormalizado = slug.toLowerCase()

  const { data } = await supabasePublic
    .from('lojas')
    .select('id, nome, slug, whatsapp, taxa_entrega, aberta')
    .eq('slug', slugNormalizado)
    .maybeSingle()

  if (data) {
    return { status: 'ativa', loja: { ...data, taxa_entrega: Number(data.taxa_entrega) } }
  }

  const { data: suspensas } = await supabasePublic.rpc('loja_suspensa_por_slug', {
    p_slug: slugNormalizado,
  })
  const suspensa = (suspensas as { nome: string; whatsapp: string }[] | null)?.[0]

  if (suspensa) return { status: 'suspensa', nome: suspensa.nome, whatsapp: suspensa.whatsapp }
  return { status: 'inexistente' }
})

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const resultado = await buscarLoja(slug)

  if (resultado.status === 'ativa') {
    return {
      title: `${resultado.loja.nome} | Cardápio digital`,
      description: `Veja o cardápio de ${resultado.loja.nome} e faça seu pedido pelo WhatsApp.`,
    }
  }

  if (resultado.status === 'suspensa') {
    return {
      title: `${resultado.nome} | Cardápio indisponível`,
      robots: { index: false, follow: false },
    }
  }

  return { title: 'Cardápio não encontrado' }
}

export default async function LojaPage({ params }: PageProps) {
  const { slug } = await params
  const resultado = await buscarLoja(slug)

  if (resultado.status === 'inexistente') notFound()

  if (resultado.status === 'suspensa') {
    return <CardapioIndisponivel nome={resultado.nome} whatsapp={resultado.whatsapp} />
  }

  const { loja } = resultado

  const [categoriasRes, produtosRes] = await Promise.all([
    supabasePublic
      .from('categorias')
      .select('id, nome, ordem')
      .eq('loja_id', loja.id)
      .order('ordem', { ascending: true })
      .order('nome', { ascending: true }),
    supabasePublic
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

  return <Cardapio loja={loja} categorias={categorias} produtos={produtos} />
}
