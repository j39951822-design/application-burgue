'use client'

import { useState } from 'react'
import { ImageOff, Pencil, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import type { Categoria, Produto, ResultadoAcao } from '@/types'
import { alternarDisponibilidade, excluirProduto } from '@/app/admin/actions'
import { formatBRL } from '@/lib/format'
import { botaoIcone, botaoPrimario, cartao } from '@/components/ui/estilos'
import ProdutoModal from './ProdutoModal'

interface Props {
  lojaId: string
  categorias: Categoria[]
  produtos: Produto[]
}

type EstadoModal = { aberto: false } | { aberto: true; produto?: Produto }

export default function ProdutosSection({ lojaId, categorias, produtos }: Props) {
  const [modal, setModal] = useState<EstadoModal>({ aberto: false })
  const [idOcupado, setIdOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function executar(id: string, acao: () => Promise<ResultadoAcao>) {
    setErro(null)
    setIdOcupado(id)
    const r = await acao()
    setIdOcupado(null)
    if (!r.ok) setErro(r.erro)
  }

  function excluir(p: Produto) {
    if (!window.confirm(`Excluir o produto "${p.nome}"? Não dá para desfazer.`)) return
    void executar(p.id, () => excluirProduto(p.id))
  }

  const semCategorias = categorias.length === 0

  return (
    <section className={cartao} aria-labelledby="titulo-produtos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <UtensilsCrossed size={22} className="text-amber-500" aria-hidden="true" />
          <h2 id="titulo-produtos" className="font-serif text-xl font-semibold text-stone-50">
            Produtos
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setModal({ aberto: true })}
          disabled={semCategorias}
          className={botaoPrimario}
        >
          <Plus size={16} aria-hidden="true" />
          Novo produto
        </button>
      </div>

      {semCategorias && (
        <p className="mt-4 text-sm text-stone-400">
          Crie ao menos uma categoria acima antes de cadastrar produtos.
        </p>
      )}

      {erro && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}

      {!semCategorias && produtos.length === 0 && (
        <p className="mt-4 text-sm text-stone-400">
          Nenhum produto ainda. Clique em &ldquo;Novo produto&rdquo; para cadastrar o primeiro.
        </p>
      )}

      <div className="mt-2 space-y-6">
        {categorias.map((categoria) => {
          const lista = produtos.filter((p) => p.categoria_id === categoria.id)
          if (lista.length === 0) return null

          return (
            <div key={categoria.id}>
              <h3 className="mt-4 border-b border-stone-800 pb-2 font-serif text-lg font-semibold text-stone-200">
                {categoria.nome}
              </h3>
              <ul className="divide-y divide-stone-800/70">
                {lista.map((p) => {
                  const ocupado = idOcupado === p.id
                  return (
                    <li key={p.id} className="flex items-center gap-3 py-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone-900">
                        {p.imagem_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imagem_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-stone-700">
                            <ImageOff size={20} aria-hidden="true" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className={`truncate font-medium ${p.disponivel ? 'text-stone-100' : 'text-stone-500'}`}>
                          {p.nome}
                        </p>
                        <p className="text-sm font-semibold tabular-nums text-amber-400">{formatBRL(p.preco)}</p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={p.disponivel}
                        aria-label={`${p.nome}: ${p.disponivel ? 'disponível' : 'esgotado'}`}
                        disabled={ocupado}
                        onClick={() => executar(p.id, () => alternarDisponibilidade(p.id, !p.disponivel))}
                        className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-50 ${
                          p.disponivel
                            ? 'border-green-500/40 bg-green-500/10 text-green-400'
                            : 'border-stone-700 bg-stone-900 text-stone-400'
                        }`}
                      >
                        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${p.disponivel ? 'bg-green-400' : 'bg-stone-500'}`} />
                        {p.disponivel ? 'Disponível' : 'Esgotado'}
                      </button>

                      <button type="button" onClick={() => setModal({ aberto: true, produto: p })} aria-label={`Editar ${p.nome}`} className={botaoIcone}>
                        <Pencil size={17} aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => excluir(p)} disabled={ocupado} aria-label={`Excluir ${p.nome}`} className={`${botaoIcone} hover:!text-red-400`}>
                        <Trash2 size={17} aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>

      {modal.aberto && (
        <ProdutoModal
          // key força o formulário a reiniciar ao trocar de produto
          key={modal.produto?.id ?? 'novo'}
          lojaId={lojaId}
          categorias={categorias}
          produto={modal.produto}
          onFechar={() => setModal({ aberto: false })}
        />
      )}
    </section>
  )
}
