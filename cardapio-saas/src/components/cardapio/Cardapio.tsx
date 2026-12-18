'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bike, Flame, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import type { Categoria, ItemCarrinho, Loja, Produto } from '@/types'
import { formatBRL } from '@/lib/format'
import { calcularTotais } from '@/lib/whatsapp'
import ProdutoCard from './ProdutoCard'
import CarrinhoDrawer from './CarrinhoDrawer'

interface Props {
  loja: Loja
  categorias: Categoria[]
  produtos: Produto[]
}

const MAX_POR_ITEM = 99

export default function Cardapio({ loja, categorias, produtos }: Props) {
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('todas')
  const [quantidades, setQuantidades] = useState<Record<string, number>>({})
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [hidratado, setHidratado] = useState(false)

  const chaveStorage = `carrinho:${loja.slug}`

  // Recupera o carrinho salvo (só itens que ainda existem e estão disponíveis)
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(chaveStorage)
      if (salvo) {
        const lido = JSON.parse(salvo) as Record<string, unknown>
        const validos: Record<string, number> = {}
        for (const p of produtos) {
          const qtd = Number(lido[p.id])
          if (p.disponivel && Number.isInteger(qtd) && qtd > 0) {
            validos[p.id] = Math.min(qtd, MAX_POR_ITEM)
          }
        }
        setQuantidades(validos)
      }
    } catch {
      // localStorage indisponível ou JSON corrompido: começa com carrinho vazio
    }
    setHidratado(true)
  }, [chaveStorage, produtos])

  useEffect(() => {
    if (!hidratado) return
    try {
      localStorage.setItem(chaveStorage, JSON.stringify(quantidades))
    } catch {
      // modo privado ou storage cheio: o carrinho segue funcionando em memória
    }
  }, [quantidades, hidratado, chaveStorage])

  const alterar = useCallback((produtoId: string, delta: number) => {
    setQuantidades((anterior) => {
      const nova = Math.max(0, Math.min(MAX_POR_ITEM, (anterior[produtoId] ?? 0) + delta))
      const copia = { ...anterior }
      if (nova === 0) delete copia[produtoId]
      else copia[produtoId] = nova
      return copia
    })
  }, [])

  const limpar = useCallback(() => setQuantidades({}), [])
  const fecharCarrinho = useCallback(() => setCarrinhoAberto(false), [])

  const itensCarrinho: ItemCarrinho[] = useMemo(
    () =>
      produtos
        .filter((p) => quantidades[p.id])
        .map((p) => ({ produto: p, quantidade: quantidades[p.id] })),
    [produtos, quantidades]
  )

  const qtdTotal = itensCarrinho.reduce((soma, i) => soma + i.quantidade, 0)
  const { subtotal } = calcularTotais(
    itensCarrinho.map((i) => ({ preco: i.produto.preco, quantidade: i.quantidade })),
    loja.taxa_entrega
  )

  // Só mostra categorias que têm produtos
  const secoes = useMemo(
    () =>
      categorias
        .map((categoria) => ({
          categoria,
          produtos: produtos.filter((p) => p.categoria_id === categoria.id),
        }))
        .filter((s) => s.produtos.length > 0),
    [categorias, produtos]
  )

  const secoesVisiveis =
    categoriaAtiva === 'todas' ? secoes : secoes.filter((s) => s.categoria.id === categoriaAtiva)

  const abaBase =
    'shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300'
  const abaAtiva = 'bg-amber-500 text-stone-950'
  const abaInativa = 'bg-stone-900 text-stone-300 hover:bg-stone-800'

  return (
    <div className="min-h-dvh bg-stone-950 text-stone-100">
      {/* Cabeçalho da loja */}
      <header className="relative overflow-hidden border-b border-stone-800/80">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(245,158,11,0.16),transparent_55%)]"
        />
        <div className="relative mx-auto max-w-3xl px-5 pb-9 pt-12">
          <Flame className="mb-4 text-amber-500" size={30} aria-hidden="true" />
          <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight text-stone-50 sm:text-5xl">
            {loja.nome}
          </h1>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-semibold ${
                loja.aberta
                  ? 'border-green-500/40 bg-green-500/10 text-green-400'
                  : 'border-red-500/40 bg-red-500/10 text-red-400'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${loja.aberta ? 'bg-green-400' : 'bg-red-400'}`}
              />
              {loja.aberta ? 'Aberto agora' : 'Fechado no momento'}
            </span>

            <span className="inline-flex items-center gap-2 text-stone-400">
              <Bike size={16} aria-hidden="true" />
              {loja.taxa_entrega > 0
                ? `Entrega ${formatBRL(loja.taxa_entrega)}`
                : 'Entrega grátis'}
            </span>
          </div>

          {!loja.aberta && (
            <p className="mt-5 max-w-md rounded-xl border border-stone-800 bg-stone-900/70 px-4 py-3 text-sm leading-relaxed text-stone-300">
              Estamos fechados agora. Você pode olhar o cardápio, mas os pedidos só voltam quando
              a loja abrir.
            </p>
          )}
        </div>
      </header>

      {/* Abas de categorias */}
      {secoes.length > 0 && (
        <nav
          aria-label="Categorias do cardápio"
          className="sticky top-0 z-30 border-b border-stone-800/80 bg-stone-950/90 backdrop-blur"
        >
          <div className="mx-auto max-w-3xl">
            <div
              role="tablist"
              className="flex gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                role="tab"
                aria-selected={categoriaAtiva === 'todas'}
                onClick={() => setCategoriaAtiva('todas')}
                className={`${abaBase} ${categoriaAtiva === 'todas' ? abaAtiva : abaInativa}`}
              >
                Todos
              </button>
              {secoes.map(({ categoria }) => (
                <button
                  key={categoria.id}
                  type="button"
                  role="tab"
                  aria-selected={categoriaAtiva === categoria.id}
                  onClick={() => setCategoriaAtiva(categoria.id)}
                  className={`${abaBase} ${categoriaAtiva === categoria.id ? abaAtiva : abaInativa}`}
                >
                  {categoria.nome}
                </button>
              ))}
            </div>
          </div>
        </nav>
      )}

      {/* Lista de produtos */}
      <main className="mx-auto max-w-3xl px-5 pb-32 pt-6">
        {secoes.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-24 text-center">
            <UtensilsCrossed size={36} className="text-stone-600" aria-hidden="true" />
            <p className="max-w-xs text-stone-400">
              O cardápio desta loja ainda está sendo montado. Volte em breve.
            </p>
          </div>
        ) : (
          secoesVisiveis.map(({ categoria, produtos: lista }) => (
            <section key={categoria.id} aria-labelledby={`cat-${categoria.id}`} className="mb-8">
              <h2
                id={`cat-${categoria.id}`}
                className="border-b border-stone-800 pb-3 font-serif text-2xl font-bold text-stone-50"
              >
                {categoria.nome}
              </h2>
              <ul className="divide-y divide-stone-900">
                {lista.map((produto) => (
                  <ProdutoCard
                    key={produto.id}
                    produto={produto}
                    quantidade={quantidades[produto.id] ?? 0}
                    podePedir={loja.aberta}
                    onAlterar={(delta) => alterar(produto.id, delta)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      {/* Barra inferior do carrinho */}
      {qtdTotal > 0 && !carrinhoAberto && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-stone-950 via-stone-950/95 to-transparent px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-8">
          <button
            type="button"
            onClick={() => setCarrinhoAberto(true)}
            className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between rounded-full bg-amber-500 pl-5 pr-6 text-stone-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <span className="flex items-center gap-3 font-bold">
              <span className="relative">
                <ShoppingBag size={22} aria-hidden="true" />
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-950 px-1 text-xs font-bold text-amber-400">
                  {qtdTotal}
                </span>
              </span>
              Ver pedido
            </span>
            <span className="font-bold tabular-nums">{formatBRL(subtotal)}</span>
          </button>
        </div>
      )}

      <CarrinhoDrawer
        aberto={carrinhoAberto}
        loja={loja}
        itens={itensCarrinho}
        onFechar={fecharCarrinho}
        onAlterar={alterar}
        onLimpar={limpar}
      />
    </div>
  )
}
