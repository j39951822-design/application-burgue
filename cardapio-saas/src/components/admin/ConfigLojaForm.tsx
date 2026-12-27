'use client'

import { useState, type FormEvent } from 'react'
import { Loader2, Store } from 'lucide-react'
import type { AcoesLoja, LojaAdmin } from '@/types'
import { formatarWhatsapp, removerDDI, slugParcial, soDigitos, whatsappParaExibicao, whatsappValido } from '@/lib/mascaras'
import { textoParaNumero } from '@/lib/format'
import { botaoPrimario, campo, cartao } from '@/components/ui/estilos'

interface Props {
  loja: LojaAdmin
  acoes: AcoesLoja
  /** true no super-admin: libera também a edição do nome e do endereço (slug) da loja */
  avancado?: boolean
}

export default function ConfigLojaForm({ loja, acoes, avancado = false }: Props) {
  const [nome, setNome] = useState(loja.nome)
  const [slug, setSlug] = useState(loja.slug)
  const [aberta, setAberta] = useState(loja.aberta)
  const [trocandoStatus, setTrocandoStatus] = useState(false)

  const [whatsapp, setWhatsapp] = useState(whatsappParaExibicao(loja.whatsapp))
  const [taxa, setTaxa] = useState(loja.taxa_entrega.toFixed(2).replace('.', ','))
  const [salvando, setSalvando] = useState(false)

  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)

  async function alternarStatus() {
    const novo = !aberta
    setErro(null)
    setSucesso(null)
    setAberta(novo) // atualiza na hora; volta atrás se o servidor recusar
    setTrocandoStatus(true)
    const r = await acoes.atualizarLoja({ aberta: novo })
    setTrocandoStatus(false)
    if (!r.ok) {
      setAberta(!novo)
      setErro(r.erro)
    }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setSucesso(null)

    const taxaNumero = textoParaNumero(taxa)
    if (!whatsappValido(removerDDI(soDigitos(whatsapp)))) {
      setErro('WhatsApp inválido. Informe o DDD e o número.')
      return
    }
    if (Number.isNaN(taxaNumero) || taxaNumero < 0) {
      setErro('Informe a taxa de entrega. Use 0 para entrega grátis.')
      return
    }

    setSalvando(true)
    const r = await acoes.atualizarLoja({
      whatsapp,
      taxa_entrega: taxaNumero,
      ...(avancado ? { nome, slug: slug.replace(/-+$/, '') } : {}),
    })
    setSalvando(false)

    if (r.ok) setSucesso('Alterações salvas.')
    else setErro(r.erro)
  }

  return (
    <section className={cartao} aria-labelledby="titulo-config">
      <div className="flex items-center gap-3">
        <Store size={22} className="text-amber-500" aria-hidden="true" />
        <h2 id="titulo-config" className="font-serif text-xl font-semibold text-stone-50">
          Configurações da loja
        </h2>
      </div>

      {/* Switch aberta/fechada */}
      <div className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-stone-950/60 px-4 py-4">
        <div>
          <p className="font-semibold text-stone-100">{aberta ? 'Loja aberta' : 'Loja fechada'}</p>
          <p className="text-sm text-stone-400">
            {aberta
              ? 'Seus clientes podem fazer pedidos agora.'
              : 'O cardápio aparece, mas ninguém consegue pedir.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={aberta}
          aria-label="Loja aberta"
          disabled={trocandoStatus}
          onClick={alternarStatus}
          className={`relative h-8 w-14 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60 ${
            aberta ? 'bg-green-600' : 'bg-stone-700'
          }`}
        >
          <span
            className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
              aberta ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <form onSubmit={salvar} className="mt-5 grid gap-5 sm:grid-cols-2" noValidate>
        {avancado && (
          <>
            <div>
              <label htmlFor="cfg-nome" className="mb-1.5 block text-sm font-medium text-stone-300">
                Nome da loja
              </label>
              <input
                id="cfg-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                maxLength={80}
                className={campo}
              />
            </div>

            <div>
              <label htmlFor="cfg-slug" className="mb-1.5 block text-sm font-medium text-stone-300">
                Endereço do cardápio
              </label>
              <div className="flex items-center rounded-xl border border-stone-700 bg-stone-900 focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/30">
                <span className="pl-4 text-stone-500">/loja/</span>
                <input
                  id="cfg-slug"
                  value={slug}
                  onChange={(e) => setSlug(slugParcial(e.target.value))}
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full bg-transparent py-3 pr-4 text-base text-stone-100 focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-xs text-stone-500">Mudar o endereço invalida o link antigo.</p>
            </div>
          </>
        )}

        <div>
          <label htmlFor="cfg-whatsapp" className="mb-1.5 block text-sm font-medium text-stone-300">
            WhatsApp que recebe os pedidos
          </label>
          <input
            id="cfg-whatsapp"
            value={whatsapp}
            onChange={(e) => setWhatsapp(formatarWhatsapp(e.target.value))}
            inputMode="tel"
            placeholder="(81) 99999-8888"
            className={campo}
          />
        </div>

        <div>
          <label htmlFor="cfg-taxa" className="mb-1.5 block text-sm font-medium text-stone-300">
            Taxa de entrega (R$)
          </label>
          <input
            id="cfg-taxa"
            value={taxa}
            onChange={(e) => setTaxa(e.target.value)}
            inputMode="decimal"
            placeholder="Ex: 6,00"
            className={campo}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button type="submit" disabled={salvando} className={botaoPrimario}>
            {salvando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            Salvar alterações
          </button>
          {sucesso && <p role="status" className="text-sm text-green-400">{sucesso}</p>}
        </div>
      </form>

      {erro && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}
    </section>
  )
}
