'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, Loader2, MessageCircle, Plus, Search, UtensilsCrossed } from 'lucide-react'
import type { LojaResumo } from '@/types'
import { alternarAssinatura } from '@/app/super-admin/actions'
import { whatsappParaExibicao } from '@/lib/mascaras'
import { formatarDataBR, situacaoVencimento } from '@/lib/cobranca'
import { botaoPrimario, campo } from '@/components/ui/estilos'
import CriarLojaModal from './CriarLojaModal'

type Filtro = 'todas' | 'ativas' | 'bloqueadas'

const dataBR = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

function Vencimento({ valor, hoje }: { valor: string | null; hoje: string }) {
  if (!valor) return <span className="text-stone-600">Sem data</span>

  const { dias, estado } = situacaoVencimento(valor, hoje)
  const cor = estado === 'vencida' ? 'text-red-400' : estado === 'atencao' ? 'text-amber-400' : 'text-stone-300'
  const nota =
    estado === 'vencida' ? `vencida há ${-dias} d` : estado === 'atencao' ? (dias === 0 ? 'vence hoje' : `em ${dias} d`) : ''

  return (
    <div>
      <p className={cor}>{formatarDataBR(valor)}</p>
      {nota && <p className={`text-xs ${cor}`}>{nota}</p>}
    </div>
  )
}

export default function LojasTabela({ lojas, hoje }: { lojas: LojaResumo[]; hoje: string }) {
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [idOcupado, setIdOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  const ativas = lojas.filter((l) => l.assinatura_ativa).length

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return lojas.filter((l) => {
      if (filtro === 'ativas' && !l.assinatura_ativa) return false
      if (filtro === 'bloqueadas' && l.assinatura_ativa) return false
      if (!termo) return true
      return [l.nome, l.slug, l.email, l.whatsapp].some((v) => v.toLowerCase().includes(termo))
    })
  }, [lojas, busca, filtro])

  async function alternar(loja: LojaResumo) {
    setErro(null)
    setIdOcupado(loja.id)
    const r = await alternarAssinatura(loja.id, !loja.assinatura_ativa)
    setIdOcupado(null)
    if (!r.ok) setErro(r.erro)
  }

  const abas: { valor: Filtro; rotulo: string }[] = [
    { valor: 'todas', rotulo: `Todas (${lojas.length})` },
    { valor: 'ativas', rotulo: `Ativas (${ativas})` },
    { valor: 'bloqueadas', rotulo: `Bloqueadas (${lojas.length - ativas})` },
  ]

  return (
    <section className="mt-8" aria-label="Lista de lojas">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {abas.map((aba) => (
            <button
              key={aba.valor}
              type="button"
              onClick={() => setFiltro(aba.valor)}
              aria-pressed={filtro === aba.valor}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                filtro === aba.valor
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {aba.rotulo}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:w-72">
            <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-500" aria-hidden="true" />
            <label htmlFor="busca-lojas" className="sr-only">Buscar lojas</label>
            <input
              id="busca-lojas"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, e-mail ou slug"
              className={`${campo} py-2.5 pl-10`}
            />
          </div>

          <button type="button" onClick={() => setCriando(true)} className={botaoPrimario}>
            <Plus size={16} aria-hidden="true" />
            Criar nova loja
          </button>
        </div>
      </div>

      {erro && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-800">
        <table className="w-full min-w-[72rem] text-left text-sm">
          <thead className="bg-stone-900/80 text-stone-400">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Loja</th>
              <th scope="col" className="px-4 py-3 font-medium">Slug</th>
              <th scope="col" className="px-4 py-3 font-medium">WhatsApp</th>
              <th scope="col" className="px-4 py-3 font-medium">Criada em</th>
              <th scope="col" className="px-4 py-3 font-medium">Vencimento</th>
              <th scope="col" className="px-4 py-3 font-medium">Assinatura</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800">
            {visiveis.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-stone-500">
                  {lojas.length === 0
                    ? 'Nenhuma loja ainda. Clique em "Criar nova loja" para começar.'
                    : 'Nenhuma loja encontrada.'}
                </td>
              </tr>
            )}

            {visiveis.map((loja) => {
              const ocupado = idOcupado === loja.id
              return (
                <tr key={loja.id} className="align-middle">
                  <td className="px-4 py-3">
                    <p className="font-medium text-stone-100">{loja.nome}</p>
                    {loja.email && <p className="text-xs text-stone-500">{loja.email}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <a
                      href={`/loja/${loja.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300"
                    >
                      /loja/{loja.slug}
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <a
                      href={`https://wa.me/${loja.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-stone-300 hover:text-green-400"
                      aria-label={`Chamar ${loja.nome} no WhatsApp`}
                    >
                      <MessageCircle size={14} aria-hidden="true" />
                      {whatsappParaExibicao(loja.whatsapp)}
                    </a>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-stone-400">{dataBR(loja.created_at)}</td>
                  <td className="px-4 py-3 tabular-nums">
                    <Vencimento valor={loja.proximo_vencimento} hoje={hoje} />
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                        loja.assinatura_ativa
                          ? 'border-green-500/40 bg-green-500/10 text-green-400'
                          : 'border-red-500/40 bg-red-500/10 text-red-400'
                      }`}
                    >
                      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${loja.assinatura_ativa ? 'bg-green-400' : 'bg-red-400'}`} />
                      {loja.assinatura_ativa ? 'Ativa' : 'Bloqueada'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/super-admin/lojas/${loja.id}`}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-amber-500/50 px-4 text-xs font-bold text-amber-400 transition hover:bg-amber-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                      >
                        <UtensilsCrossed size={14} aria-hidden="true" />
                        Montar cardápio
                      </Link>
                      <button
                        type="button"
                        onClick={() => alternar(loja)}
                        disabled={ocupado}
                        className={`inline-flex h-9 min-w-24 items-center justify-center gap-2 rounded-full px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-50 ${
                          loja.assinatura_ativa
                            ? 'border border-red-500/50 text-red-400 hover:bg-red-500/10'
                            : 'bg-green-600 text-white hover:bg-green-500'
                        }`}
                      >
                        {ocupado && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                        {loja.assinatura_ativa ? 'Bloquear' : 'Ativar'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {criando && <CriarLojaModal onFechar={() => setCriando(false)} />}
    </section>
  )
}
