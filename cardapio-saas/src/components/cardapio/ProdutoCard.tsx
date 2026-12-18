'use client'

import { ImageOff, Minus, Plus } from 'lucide-react'
import type { Produto } from '@/types'
import { formatBRL } from '@/lib/format'

interface Props {
  produto: Produto
  quantidade: number
  /** false quando a loja está fechada */
  podePedir: boolean
  onAlterar: (delta: number) => void
}

export default function ProdutoCard({ produto, quantidade, podePedir, onAlterar }: Props) {
  const esgotado = !produto.disponivel
  const bloqueado = esgotado || !podePedir

  return (
    <li className="flex gap-4 py-5">
      <div className="min-w-0 flex-1">
        {/* Linha de cardápio impresso: nome ........ preço */}
        <div className="flex items-baseline gap-2">
          <h3
            className={`font-serif text-lg font-semibold leading-snug ${
              esgotado ? 'text-stone-500' : 'text-stone-100'
            }`}
          >
            {produto.nome}
          </h3>
          <span
            aria-hidden="true"
            className="mb-1 min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-stone-700"
          />
          <span
            className={`shrink-0 font-serif text-lg font-semibold tabular-nums ${
              esgotado ? 'text-stone-600 line-through' : 'text-amber-400'
            }`}
          >
            {formatBRL(produto.preco)}
          </span>
        </div>

        {produto.descricao && (
          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-stone-400">
            {produto.descricao}
          </p>
        )}

        <div className="mt-3 h-10">
          {esgotado ? (
            <span className="inline-flex h-8 items-center rounded-full border border-stone-700 px-3 text-xs font-medium text-stone-400">
              Esgotado
            </span>
          ) : quantidade === 0 ? (
            <button
              type="button"
              onClick={() => onAlterar(1)}
              disabled={bloqueado}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-amber-500 px-4 text-sm font-semibold text-stone-950 transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
            >
              <Plus size={16} strokeWidth={3} aria-hidden="true" />
              Adicionar
            </button>
          ) : (
            <div className="inline-flex h-10 items-center rounded-full border border-amber-500/60 bg-amber-500/10">
              <button
                type="button"
                onClick={() => onAlterar(-1)}
                aria-label={`Remover um ${produto.nome}`}
                className="flex h-10 w-10 items-center justify-center rounded-full text-amber-400 transition hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <Minus size={16} strokeWidth={3} aria-hidden="true" />
              </button>
              <span className="w-7 text-center text-sm font-bold tabular-nums text-stone-100" aria-live="polite">
                {quantidade}
              </span>
              <button
                type="button"
                onClick={() => onAlterar(1)}
                disabled={bloqueado}
                aria-label={`Adicionar mais um ${produto.nome}`}
                className="flex h-10 w-10 items-center justify-center rounded-full text-amber-400 transition hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-40"
              >
                <Plus size={16} strokeWidth={3} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        className={`relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-stone-900 sm:h-32 sm:w-32 ${
          esgotado ? 'opacity-50 grayscale' : ''
        }`}
      >
        {produto.imagem_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={produto.imagem_url}
            alt={produto.nome}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-stone-700">
            <ImageOff size={28} aria-hidden="true" />
          </div>
        )}
      </div>
    </li>
  )
}
