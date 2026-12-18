'use client'

import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Banknote,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Send,
  StickyNote,
  Trash2,
  User,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { FormaPagamento, ItemCarrinho, Loja } from '@/types'
import { formatBRL, textoParaNumero } from '@/lib/format'
import { calcularTotais, gerarLinkWhatsApp } from '@/lib/whatsapp'

interface Props {
  aberto: boolean
  loja: Loja
  itens: ItemCarrinho[]
  onFechar: () => void
  onAlterar: (produtoId: string, delta: number) => void
  onLimpar: () => void
}

const PAGAMENTOS: { valor: FormaPagamento; rotulo: string; Icone: LucideIcon }[] = [
  { valor: 'pix', rotulo: 'Pix', Icone: QrCode },
  { valor: 'cartao', rotulo: 'Cartão', Icone: CreditCard },
  { valor: 'dinheiro', rotulo: 'Dinheiro', Icone: Banknote },
]

const campo =
  'w-full rounded-xl border border-stone-700 bg-stone-900 px-4 py-3 text-base text-stone-100 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30'

export default function CarrinhoDrawer({ aberto, loja, itens, onFechar, onAlterar, onLimpar }: Props) {
  const [etapa, setEtapa] = useState<'itens' | 'dados'>('itens')
  const [cliente, setCliente] = useState('')
  const [endereco, setEndereco] = useState('')
  const [pagamento, setPagamento] = useState<FormaPagamento>('pix')
  const [trocoTexto, setTrocoTexto] = useState('')
  const [semTroco, setSemTroco] = useState(false)
  const [observacoes, setObservacoes] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})

  const { subtotal, total } = calcularTotais(
    itens.map((i) => ({ preco: i.produto.preco, quantidade: i.quantidade })),
    loja.taxa_entrega
  )

  // Trava o scroll do fundo e fecha com Esc
  useEffect(() => {
    if (!aberto) return
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const aoPressionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', aoPressionar)
    return () => {
      document.body.style.overflow = overflowAnterior
      window.removeEventListener('keydown', aoPressionar)
    }
  }, [aberto, onFechar])

  // Se esvaziar o carrinho, volta para a etapa dos itens
  useEffect(() => {
    if (itens.length === 0) setEtapa('itens')
  }, [itens.length])

  if (!aberto) return null

  function validar(): { ok: boolean; trocoPara: number | null } {
    const novos: Record<string, string> = {}
    let trocoPara: number | null = null

    if (cliente.trim().length < 2) novos.cliente = 'Informe seu nome.'
    if (endereco.trim().length < 5) novos.endereco = 'Informe rua, número e bairro para a entrega.'

    if (pagamento === 'dinheiro' && !semTroco) {
      const valor = textoParaNumero(trocoTexto)
      if (Number.isNaN(valor)) {
        novos.troco = 'Informe com quanto vai pagar ou marque "Não preciso de troco".'
      } else if (valor < total) {
        novos.troco = `O valor precisa ser igual ou maior que ${formatBRL(total)}.`
      } else {
        trocoPara = valor
      }
    }

    setErros(novos)
    return { ok: Object.keys(novos).length === 0, trocoPara }
  }

  function enviarPedido() {
    if (!loja.aberta) return
    const { ok, trocoPara } = validar()
    if (!ok) return

    const link = gerarLinkWhatsApp({
      lojaNome: loja.nome,
      whatsapp: loja.whatsapp,
      itens: itens.map((i) => ({
        nome: i.produto.nome,
        preco: i.produto.preco,
        quantidade: i.quantidade,
      })),
      taxaEntrega: loja.taxa_entrega,
      cliente,
      endereco,
      pagamento,
      trocoPara: pagamento === 'dinheiro' ? trocoPara : null,
      observacoes,
    })

    window.open(link, '_blank', 'noopener,noreferrer')
  }

  const resumoValores = (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between text-stone-400">
        <dt>Subtotal</dt>
        <dd className="tabular-nums">{formatBRL(subtotal)}</dd>
      </div>
      <div className="flex justify-between text-stone-400">
        <dt>Taxa de entrega</dt>
        <dd className="tabular-nums">
          {loja.taxa_entrega > 0 ? formatBRL(loja.taxa_entrega) : 'Grátis'}
        </dd>
      </div>
      <div className="flex items-baseline justify-between border-t border-stone-800 pt-3">
        <dt className="font-serif text-lg font-semibold text-stone-100">Total</dt>
        <dd className="font-serif text-2xl font-bold tabular-nums text-amber-400">
          {formatBRL(total)}
        </dd>
      </div>
    </dl>
  )

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Seu pedido">
      <button
        type="button"
        aria-label="Fechar carrinho"
        onClick={onFechar}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />

      <div className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl border border-stone-800 bg-stone-950 shadow-2xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[28rem] sm:rounded-none sm:rounded-l-3xl">
        {/* Cabeçalho */}
        <div className="flex items-center gap-3 border-b border-stone-800 px-5 py-4">
          {etapa === 'dados' && (
            <button
              type="button"
              onClick={() => setEtapa('itens')}
              aria-label="Voltar para os itens"
              className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-stone-300 hover:bg-stone-800"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          )}
          <h2 className="flex-1 font-serif text-xl font-semibold text-stone-100">
            {etapa === 'itens' ? 'Seu pedido' : 'Dados da entrega'}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-stone-300 hover:bg-stone-800"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {itens.length === 0 ? (
            <p className="py-16 text-center text-stone-400">
              Seu carrinho está vazio. Escolha algo no cardápio para começar.
            </p>
          ) : etapa === 'itens' ? (
            <>
              <ul className="divide-y divide-stone-800">
                {itens.map(({ produto, quantidade }) => (
                  <li key={produto.id} className="flex items-center gap-3 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-stone-100">{produto.nome}</p>
                      <p className="text-sm tabular-nums text-stone-400">
                        {formatBRL(produto.preco)} cada
                      </p>
                    </div>
                    <div className="inline-flex h-9 items-center rounded-full border border-stone-700">
                      <button
                        type="button"
                        onClick={() => onAlterar(produto.id, -1)}
                        aria-label={`Remover um ${produto.nome}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-stone-300 hover:bg-stone-800"
                      >
                        <Minus size={14} strokeWidth={3} aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums text-stone-100">
                        {quantidade}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAlterar(produto.id, 1)}
                        aria-label={`Adicionar mais um ${produto.nome}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-stone-300 hover:bg-stone-800"
                      >
                        <Plus size={14} strokeWidth={3} aria-hidden="true" />
                      </button>
                    </div>
                    <p className="w-20 text-right font-semibold tabular-nums text-stone-100">
                      {formatBRL(produto.preco * quantidade)}
                    </p>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={onLimpar}
                className="mt-2 inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-stone-500 hover:text-red-400"
              >
                <Trash2 size={15} aria-hidden="true" />
                Limpar carrinho
              </button>
            </>
          ) : (
            <div className="space-y-5">
              <div>
                <label htmlFor="cliente" className="mb-1.5 flex items-center gap-2 text-sm font-medium text-stone-300">
                  <User size={15} aria-hidden="true" /> Seu nome
                </label>
                <input
                  id="cliente"
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                  autoComplete="name"
                  placeholder="Como podemos te chamar?"
                  className={campo}
                  aria-invalid={!!erros.cliente}
                />
                {erros.cliente && <p className="mt-1.5 text-sm text-red-400">{erros.cliente}</p>}
              </div>

              <div>
                <label htmlFor="endereco" className="mb-1.5 flex items-center gap-2 text-sm font-medium text-stone-300">
                  <MapPin size={15} aria-hidden="true" /> Endereço de entrega
                </label>
                <textarea
                  id="endereco"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  rows={2}
                  autoComplete="street-address"
                  placeholder="Rua, número, bairro e ponto de referência"
                  className={`${campo} resize-none`}
                  aria-invalid={!!erros.endereco}
                />
                {erros.endereco && <p className="mt-1.5 text-sm text-red-400">{erros.endereco}</p>}
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-stone-300">Forma de pagamento</legend>
                <div className="grid grid-cols-3 gap-2">
                  {PAGAMENTOS.map(({ valor, rotulo, Icone }) => {
                    const ativo = pagamento === valor
                    return (
                      <label
                        key={valor}
                        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber-300 ${
                          ativo
                            ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                            : 'border-stone-700 bg-stone-900 text-stone-400 hover:border-stone-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="pagamento"
                          value={valor}
                          checked={ativo}
                          onChange={() => setPagamento(valor)}
                          className="sr-only"
                        />
                        <Icone size={20} aria-hidden="true" />
                        {rotulo}
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              {pagamento === 'dinheiro' && (
                <div>
                  <label htmlFor="troco" className="mb-1.5 block text-sm font-medium text-stone-300">
                    Troco para quanto?
                  </label>
                  <input
                    id="troco"
                    value={trocoTexto}
                    onChange={(e) => setTrocoTexto(e.target.value)}
                    disabled={semTroco}
                    inputMode="decimal"
                    placeholder="Ex: 100,00"
                    className={`${campo} disabled:opacity-40`}
                    aria-invalid={!!erros.troco}
                  />
                  <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-stone-400">
                    <input
                      type="checkbox"
                      checked={semTroco}
                      onChange={(e) => setSemTroco(e.target.checked)}
                      className="h-4 w-4 accent-amber-500"
                    />
                    Não preciso de troco
                  </label>
                  {erros.troco && <p className="mt-1.5 text-sm text-red-400">{erros.troco}</p>}
                </div>
              )}

              <div>
                <label htmlFor="obs" className="mb-1.5 flex items-center gap-2 text-sm font-medium text-stone-300">
                  <StickyNote size={15} aria-hidden="true" /> Observações (opcional)
                </label>
                <textarea
                  id="obs"
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  rows={2}
                  maxLength={300}
                  placeholder="Ex: sem cebola, ponto da carne, campainha estragada"
                  className={`${campo} resize-none`}
                />
              </div>
            </div>
          )}
        </div>

        {/* Rodapé fixo */}
        {itens.length > 0 && (
          <div className="space-y-4 border-t border-stone-800 bg-stone-950 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
            {resumoValores}

            {!loja.aberta && (
              <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                A loja está fechada no momento. Você poderá enviar o pedido quando ela abrir.
              </p>
            )}

            {etapa === 'itens' ? (
              <button
                type="button"
                onClick={() => setEtapa('dados')}
                className="h-12 w-full rounded-full bg-amber-500 text-base font-bold text-stone-950 transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                Continuar
              </button>
            ) : (
              <button
                type="button"
                onClick={enviarPedido}
                disabled={!loja.aberta}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-green-600 text-base font-bold text-white transition hover:bg-green-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
              >
                <Send size={18} aria-hidden="true" />
                Enviar pedido no WhatsApp
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
