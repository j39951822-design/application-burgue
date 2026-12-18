'use client'

import { useState, type FormEvent } from 'react'
import { Check, Loader2, Pencil, Plus, Tags, Trash2, X } from 'lucide-react'
import type { Categoria, ResultadoAcao } from '@/types'
import { criarCategoria, excluirCategoria, renomearCategoria } from '@/app/admin/actions'
import { botaoIcone, botaoPrimario, campo, cartao } from '@/components/ui/estilos'

interface Props {
  categorias: Categoria[]
  /** id da categoria -> quantidade de produtos (para avisar antes de excluir) */
  qtdProdutos: Record<string, number>
}

export default function CategoriasSection({ categorias, qtdProdutos }: Props) {
  const [novoNome, setNovoNome] = useState('')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [nomeEditado, setNomeEditado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function executar(acao: () => Promise<ResultadoAcao>): Promise<boolean> {
    setErro(null)
    setOcupado(true)
    const r = await acao()
    setOcupado(false)
    if (!r.ok) setErro(r.erro)
    return r.ok
  }

  async function adicionar(e: FormEvent) {
    e.preventDefault()
    if (!novoNome.trim()) return
    if (await executar(() => criarCategoria(novoNome))) setNovoNome('')
  }

  async function salvarEdicao(e: FormEvent, id: string) {
    e.preventDefault()
    if (await executar(() => renomearCategoria(id, nomeEditado))) setEditandoId(null)
  }

  async function excluir(c: Categoria) {
    const qtd = qtdProdutos[c.id] ?? 0
    const aviso =
      qtd > 0
        ? `Excluir "${c.nome}"? Os ${qtd} produto(s) dessa categoria também serão excluídos. Não dá para desfazer.`
        : `Excluir a categoria "${c.nome}"?`
    if (!window.confirm(aviso)) return
    await executar(() => excluirCategoria(c.id))
  }

  return (
    <section className={cartao} aria-labelledby="titulo-categorias">
      <div className="flex items-center gap-3">
        <Tags size={22} className="text-amber-500" aria-hidden="true" />
        <h2 id="titulo-categorias" className="font-serif text-xl font-semibold text-stone-50">
          Categorias
        </h2>
      </div>

      <form onSubmit={adicionar} className="mt-5 flex gap-3">
        <label htmlFor="nova-categoria" className="sr-only">Nome da nova categoria</label>
        <input
          id="nova-categoria"
          value={novoNome}
          onChange={(e) => setNovoNome(e.target.value)}
          maxLength={60}
          placeholder="Ex: Burgers, Combos, Bebidas"
          className={campo}
        />
        <button type="submit" disabled={ocupado || !novoNome.trim()} className={`${botaoPrimario} shrink-0`}>
          {ocupado ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
          Criar
        </button>
      </form>

      {erro && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}

      {categorias.length === 0 ? (
        <p className="mt-5 text-sm text-stone-400">
          Você ainda não tem categorias. Crie a primeira para começar a cadastrar produtos.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-stone-800">
          {categorias.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-3">
              {editandoId === c.id ? (
                <form onSubmit={(e) => salvarEdicao(e, c.id)} className="flex flex-1 items-center gap-2">
                  <label htmlFor={`cat-${c.id}`} className="sr-only">Nome da categoria</label>
                  <input
                    id={`cat-${c.id}`}
                    value={nomeEditado}
                    onChange={(e) => setNomeEditado(e.target.value)}
                    maxLength={60}
                    autoFocus
                    className={`${campo} py-2`}
                  />
                  <button type="submit" disabled={ocupado} aria-label="Salvar nome" className={botaoIcone}>
                    <Check size={18} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => setEditandoId(null)} aria-label="Cancelar edição" className={botaoIcone}>
                    <X size={18} aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-stone-100">{c.nome}</p>
                    <p className="text-sm text-stone-500">
                      {qtdProdutos[c.id] ?? 0} produto(s)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditandoId(c.id)
                      setNomeEditado(c.nome)
                      setErro(null)
                    }}
                    aria-label={`Editar categoria ${c.nome}`}
                    className={botaoIcone}
                  >
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => excluir(c)}
                    disabled={ocupado}
                    aria-label={`Excluir categoria ${c.nome}`}
                    className={`${botaoIcone} hover:!text-red-400`}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
