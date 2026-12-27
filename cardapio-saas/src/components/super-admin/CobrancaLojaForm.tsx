'use client'

import { useState, type FormEvent } from 'react'
import { Check, CalendarPlus, Copy, Loader2, MessageCircle, Wallet } from 'lucide-react'
import { salvarCobrancaAdmin } from '@/app/super-admin/actions'
import { adicionarUmMes, dataIsoValida, linkWhatsApp, mensagemCobranca } from '@/lib/cobranca'
import { botaoPrimario, botaoSecundario, campo, cartao } from '@/components/ui/estilos'
import type { DadosCobranca } from '@/types'

interface Props {
  lojaId: string
  nomeLoja: string
  /** WhatsApp da loja (só dígitos com 55), para abrir a conversa com o lojista */
  whatsappLoja: string
  inicial: DadosCobranca
}

const marca = process.env.NEXT_PUBLIC_NOME_PRODUTO?.trim() || 'Cardápio Digital'

export default function CobrancaLojaForm({ lojaId, nomeLoja, whatsappLoja, inicial }: Props) {
  const [vencimento, setVencimento] = useState(inicial.proximo_vencimento)
  const [link, setLink] = useState(inicial.link_pagamento)
  const [clienteId, setClienteId] = useState(inicial.cliente_cobranca_id)
  const [assinaturaId, setAssinaturaId] = useState(inicial.assinatura_externa_id)

  const [salvando, setSalvando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)

  // A mensagem usa o que está nos campos agora (dá para copiar antes de salvar)
  const mensagem = mensagemCobranca({
    nomeLoja,
    vencimento: dataIsoValida(vencimento) ? vencimento : null,
    link: link.trim() || null,
    marca,
  })

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setSucesso(null)
    setSalvando(true)
    const r = await salvarCobrancaAdmin(lojaId, {
      proximo_vencimento: vencimento,
      link_pagamento: link,
      cliente_cobranca_id: clienteId,
      assinatura_externa_id: assinaturaId,
    })
    setSalvando(false)

    if (r.ok) setSucesso('Cobrança salva.')
    else setErro(r.erro)
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      // Navegador sem permissão de área de transferência: deixa copiar na mão
      window.prompt('Copie a mensagem de cobrança:', mensagem)
    }
  }

  function avancarUmMes() {
    const proximo = dataIsoValida(vencimento) ? adicionarUmMes(vencimento) : null
    if (proximo) setVencimento(proximo)
  }

  return (
    <section className={cartao} aria-labelledby="titulo-cobranca">
      <div className="flex items-center gap-3">
        <Wallet size={22} className="text-amber-500" aria-hidden="true" />
        <h2 id="titulo-cobranca" className="font-serif text-xl font-semibold text-stone-50">
          Cobrança da mensalidade
        </h2>
      </div>
      <p className="mt-1 text-sm text-stone-400">
        Só você altera estes dados. O webhook de pagamento atualiza o vencimento e a assinatura sozinho quando o
        Asaas confirma um pagamento.
      </p>

      <form onSubmit={salvar} className="mt-5 grid gap-5 sm:grid-cols-2" noValidate>
        <div>
          <label htmlFor="cb-venc" className="mb-1.5 block text-sm font-medium text-stone-300">
            Próximo vencimento
          </label>
          <div className="flex gap-2">
            <input
              id="cb-venc"
              type="date"
              value={vencimento}
              onChange={(e) => setVencimento(e.target.value)}
              className={campo}
            />
            <button
              type="button"
              onClick={avancarUmMes}
              disabled={!dataIsoValida(vencimento)}
              className={`${botaoSecundario} shrink-0 px-4`}
              title="Soma 1 mês à data (útil quando o lojista paga por fora)"
            >
              <CalendarPlus size={16} aria-hidden="true" />
              +1 mês
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="cb-link" className="mb-1.5 block text-sm font-medium text-stone-300">
            Link de pagamento do mês
          </label>
          <input
            id="cb-link"
            type="url"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            autoCapitalize="none"
            placeholder="https://www.asaas.com/i/..."
            className={campo}
          />
        </div>

        <div>
          <label htmlFor="cb-cliente" className="mb-1.5 block text-sm font-medium text-stone-300">
            ID do cliente no Asaas
          </label>
          <input
            id="cb-cliente"
            value={clienteId}
            onChange={(e) => setClienteId(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
            placeholder="cus_000005219613"
            className={campo}
          />
        </div>

        <div>
          <label htmlFor="cb-assinatura" className="mb-1.5 block text-sm font-medium text-stone-300">
            ID da assinatura no Asaas
          </label>
          <input
            id="cb-assinatura"
            value={assinaturaId}
            onChange={(e) => setAssinaturaId(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
            placeholder="sub_abc123"
            className={campo}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button type="submit" disabled={salvando} className={botaoPrimario}>
            {salvando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            Salvar cobrança
          </button>
          {sucesso && <p role="status" className="text-sm text-green-400">{sucesso}</p>}
        </div>
      </form>

      {erro && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}

      {/* Mensagem pronta para o WhatsApp */}
      <div className="mt-6 border-t border-stone-800 pt-5">
        <h3 className="text-sm font-semibold text-stone-200">Mensagem de cobrança</h3>
        <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-stone-950/70 p-4 font-sans text-sm leading-relaxed text-stone-300">
          {mensagem}
        </pre>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={copiar} className={botaoPrimario}>
            {copiado ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copiado ? 'Mensagem copiada!' : 'Copiar cobrança para WhatsApp'}
          </button>
          <a
            href={linkWhatsApp(whatsappLoja, mensagem)}
            target="_blank"
            rel="noopener noreferrer"
            className={botaoSecundario}
          >
            <MessageCircle size={16} aria-hidden="true" />
            Abrir conversa com o lojista
          </a>
        </div>
      </div>
    </section>
  )
}
