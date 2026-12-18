import type { FormaPagamento } from '@/types'
import { formatBRL } from '@/lib/format'

export interface LinhaPedido {
  nome: string
  preco: number
  quantidade: number
}

export interface DadosPedido {
  lojaNome: string
  /** Somente dígitos com DDI. Ex: 5581999998888 */
  whatsapp: string
  itens: LinhaPedido[]
  taxaEntrega: number
  cliente: string
  endereco: string
  pagamento: FormaPagamento
  /** Valor com que o cliente vai pagar em dinheiro. null = não precisa de troco. */
  trocoPara: number | null
  observacoes: string
}

const arredondar = (v: number) => Math.round(v * 100) / 100

export function calcularTotais(
  itens: Pick<LinhaPedido, 'preco' | 'quantidade'>[],
  taxaEntrega: number
) {
  const subtotal = arredondar(itens.reduce((soma, i) => soma + i.preco * i.quantidade, 0))
  const total = arredondar(subtotal + taxaEntrega)
  return { subtotal, total }
}

const ROTULO_PAGAMENTO: Record<FormaPagamento, string> = {
  pix: 'Pix',
  cartao: 'Cartão (maquininha na entrega)',
  dinheiro: 'Dinheiro',
}

export function rotuloPagamento(forma: FormaPagamento): string {
  return ROTULO_PAGAMENTO[forma]
}

export function montarMensagem(d: DadosPedido): string {
  const { subtotal, total } = calcularTotais(d.itens, d.taxaEntrega)
  const linha = '━━━━━━━━━━━━━━━'

  const linhas: string[] = [
    `🍔 *NOVO PEDIDO - ${d.lojaNome}*`,
    linha,
    `👤 *Cliente:* ${d.cliente.trim()}`,
    `📍 *Endereço:* ${d.endereco.trim()}`,
    '',
    '🧾 *ITENS DO PEDIDO*',
    ...d.itens.map(
      (i) => `▪️ ${i.quantidade}x ${i.nome} - ${formatBRL(arredondar(i.preco * i.quantidade))}`
    ),
    linha,
    `🛒 Subtotal: ${formatBRL(subtotal)}`,
    `🛵 Entrega: ${d.taxaEntrega > 0 ? formatBRL(d.taxaEntrega) : 'Grátis'}`,
    `💰 *TOTAL: ${formatBRL(total)}*`,
    '',
    `💳 *Pagamento:* ${ROTULO_PAGAMENTO[d.pagamento]}`,
  ]

  if (d.pagamento === 'dinheiro') {
    if (d.trocoPara !== null) {
      linhas.push(
        `💵 Troco para: ${formatBRL(d.trocoPara)} (devolver ${formatBRL(arredondar(d.trocoPara - total))})`
      )
    } else {
      linhas.push('💵 Não precisa de troco')
    }
  }

  if (d.observacoes.trim()) {
    linhas.push('', `📝 *Observações:* ${d.observacoes.trim()}`)
  }

  return linhas.join('\n')
}

export function gerarLinkWhatsApp(d: DadosPedido): string {
  return `https://wa.me/${d.whatsapp}?text=${encodeURIComponent(montarMensagem(d))}`
}
