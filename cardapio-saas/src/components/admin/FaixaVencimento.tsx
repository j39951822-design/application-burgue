import { AlertTriangle, CalendarClock, CreditCard } from 'lucide-react'
import { formatarDataBR, hojeSaoPaulo, linkWhatsApp, situacaoVencimento } from '@/lib/cobranca'

interface Props {
  nomeLoja: string
  vencimento: string
  /** Link de pagamento do mês. Se vazio, o botão abre o WhatsApp do suporte. */
  linkPagamento: string | null
}

/**
 * Faixa no topo do /admin com o próximo vencimento da mensalidade. Discreta enquanto faltam mais de
 * 5 dias; âmbar de 5 dias até o dia do vencimento; vermelha depois de vencida.
 */
export default function FaixaVencimento({ nomeLoja, vencimento, linkPagamento }: Props) {
  const { dias, estado } = situacaoVencimento(vencimento, hojeSaoPaulo())
  if (Number.isNaN(dias)) return null

  const data = formatarDataBR(vencimento)

  const numeroSuporte = (process.env.NEXT_PUBLIC_SUPORTE_WHATSAPP ?? '').replace(/\D/g, '')
  const href =
    linkPagamento ||
    (numeroSuporte
      ? linkWhatsApp(numeroSuporte, `Olá! Quero pagar a mensalidade do cardápio digital da loja ${nomeLoja}.`)
      : null)

  if (estado === 'normal') {
    return (
      <div className="border-b border-stone-800/80 bg-stone-900/40">
        <p className="mx-auto flex max-w-4xl items-center gap-2 px-5 py-2 text-sm text-stone-400">
          <CalendarClock size={15} className="shrink-0" aria-hidden="true" />
          Próximo vencimento da mensalidade: <span className="font-medium text-stone-300">{data}</span>
        </p>
      </div>
    )
  }

  const vencida = estado === 'vencida'
  const diasAtraso = -dias

  const texto = vencida
    ? `Mensalidade vencida há ${diasAtraso} ${diasAtraso === 1 ? 'dia' : 'dias'} (${data}). Regularize para não perder o acesso.`
    : dias === 0
      ? `Sua mensalidade vence hoje (${data}).`
      : dias === 1
        ? `Sua mensalidade vence amanhã (${data}).`
        : `Sua mensalidade vence em ${dias} dias (${data}).`

  return (
    <div
      role="status"
      className={`border-b ${
        vencida ? 'border-red-500/40 bg-red-500/10 text-red-100' : 'border-amber-500/40 bg-amber-500/10 text-amber-100'
      }`}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm font-medium">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          {texto}
        </p>

        {href && (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
              vencida ? 'bg-red-500 text-white hover:bg-red-400' : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
            }`}
          >
            <CreditCard size={16} aria-hidden="true" />
            Pagar mensalidade
          </a>
        )}
      </div>
    </div>
  )
}
