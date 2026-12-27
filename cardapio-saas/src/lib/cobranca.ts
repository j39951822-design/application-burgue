/**
 * Regras de cobrança da mensalidade: datas (sempre no fuso de São Paulo, sem depender do relógio do
 * navegador), situação do vencimento, mensagem de cobrança e a decisão do webhook de pagamento.
 * Funções puras: funcionam no servidor e no navegador.
 */

const FUSO = 'America/Sao_Paulo'
const ISO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/

/** Dias de tolerância depois do vencimento antes de bloquear a loja. */
export const TOLERANCIA_DIAS = 3
/** A faixa do /admin fica em destaque quando faltam 5 dias ou menos. */
export const DIAS_AVISO = 5

function partes(iso: string): [number, number, number] | null {
  const m = ISO_DATA.exec(iso)
  if (!m) return null
  const ano = Number(m[1])
  const mes = Number(m[2])
  const dia = Number(m[3])
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null
  return [ano, mes, dia]
}

export const dataIsoValida = (iso: string) => partes(iso) !== null

/** Data de hoje em São Paulo, no formato AAAA-MM-DD. */
export function hojeSaoPaulo(agora: Date = new Date()): string {
  return agora.toLocaleDateString('en-CA', { timeZone: FUSO })
}

/** Quantos dias de `deIso` até `ateIso` (positivo se `ateIso` é depois). */
export function diasEntre(deIso: string, ateIso: string): number {
  const a = partes(deIso)
  const b = partes(ateIso)
  if (!a || !b) return NaN
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000)
}

/** Soma 1 mês mantendo o dia (31/01 vira 28/02 ou 29/02). Devolve null se a data for inválida. */
export function adicionarUmMes(iso: string): string | null {
  const p = partes(iso)
  if (!p) return null
  let [ano, mes] = p
  const dia = p[2]
  mes += 1
  if (mes > 12) {
    mes = 1
    ano += 1
  }
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  return `${ano}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, ultimoDia)).padStart(2, '0')}`
}

/** "2027-01-10" vira "10/01/2027". */
export function formatarDataBR(iso: string): string {
  const p = partes(iso)
  return p ? `${String(p[2]).padStart(2, '0')}/${String(p[1]).padStart(2, '0')}/${p[0]}` : iso
}

export type EstadoVencimento = 'normal' | 'atencao' | 'vencida'

/** `dias` é positivo quando falta tempo, 0 no dia do vencimento e negativo quando já venceu. */
export function situacaoVencimento(vencimento: string, hoje: string): { dias: number; estado: EstadoVencimento } {
  const dias = diasEntre(hoje, vencimento)
  const estado: EstadoVencimento = dias < 0 ? 'vencida' : dias <= DIAS_AVISO ? 'atencao' : 'normal'
  return { dias, estado }
}

export function linkWhatsApp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

/** Mensagem pronta para colar no WhatsApp do lojista. */
export function mensagemCobranca(dados: {
  nomeLoja: string
  vencimento: string | null
  link: string | null
  marca?: string
}): string {
  const marca = dados.marca?.trim() || 'Cardápio Digital'
  const linhas = [
    'Olá! Tudo bem? 👋',
    '',
    `Aqui é do *${marca}*, falando sobre o cardápio digital da *${dados.nomeLoja}*.`,
    '',
    'Passando para lembrar da mensalidade:',
  ]

  if (dados.vencimento) linhas.push(`📅 Vencimento: *${formatarDataBR(dados.vencimento)}*`)

  if (dados.link) {
    linhas.push(`💳 Link para pagamento: ${dados.link}`)
    linhas.push('', 'Assim que o pagamento for confirmado, seu acesso segue ativo automaticamente.')
  } else {
    linhas.push('', 'Se preferir, responda esta mensagem que envio o link de pagamento do mês.')
  }

  linhas.push('Qualquer dúvida, é só responder por aqui.', '', 'Obrigado pela parceria! 🍔')
  return linhas.join('\n')
}

// ------------------------------------------------------------ WEBHOOK DE PAGAMENTO

export interface LojaCobranca {
  id: string
  assinatura_ativa: boolean
  proximo_vencimento: string | null
}

export type DecisaoWebhook =
  | { acao: 'ativar'; proximo_vencimento: string }
  | { acao: 'bloquear' }
  | { acao: 'ignorar'; motivo: string }

export const EVENTOS_PAGAMENTO_CONFIRMADO = ['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED']
export const EVENTO_PAGAMENTO_ATRASADO = 'PAYMENT_OVERDUE'

/**
 * Decide o que fazer com a loja para um evento do Asaas. Não toca no banco.
 *
 * Pagamento confirmado: o novo vencimento é calculado a partir do vencimento DA COBRANÇA PAGA (dueDate)
 * + 1 mês, e só vale se for posterior ao vencimento atual da loja. Isso torna o webhook idempotente:
 * o Asaas reenvia eventos e manda PAYMENT_CONFIRMED e PAYMENT_RECEIVED para o mesmo pagamento
 * (cartão), e sem esta regra cada reenvio somaria outro mês. Sem dueDate no evento, usa o
 * vencimento atual da loja.
 *
 * Atraso: só bloqueia se já se passaram TOLERANCIA_DIAS desde o vencimento da loja.
 */
export function decidirWebhook(
  evento: string,
  loja: LojaCobranca,
  dueDatePagamento: string | null,
  hoje: string
): DecisaoWebhook {
  const vencPago = dueDatePagamento && dataIsoValida(dueDatePagamento) ? dueDatePagamento : null

  if (EVENTOS_PAGAMENTO_CONFIRMADO.includes(evento)) {
    const base = vencPago ?? loja.proximo_vencimento ?? hoje
    const novo = adicionarUmMes(base)
    if (!novo) return { acao: 'ignorar', motivo: 'data inválida' }

    // ISO AAAA-MM-DD ordena corretamente como texto
    if (loja.proximo_vencimento && novo <= loja.proximo_vencimento) {
      return { acao: 'ignorar', motivo: 'pagamento já contabilizado' }
    }
    return { acao: 'ativar', proximo_vencimento: novo }
  }

  if (evento === EVENTO_PAGAMENTO_ATRASADO) {
    const referencia = loja.proximo_vencimento ?? vencPago
    if (!referencia) return { acao: 'ignorar', motivo: 'loja sem vencimento definido' }
    if (!loja.assinatura_ativa) return { acao: 'ignorar', motivo: 'loja já está bloqueada' }

    const diasDeAtraso = diasEntre(referencia, hoje)
    if (!(diasDeAtraso >= TOLERANCIA_DIAS)) {
      return { acao: 'ignorar', motivo: `dentro da tolerância de ${TOLERANCIA_DIAS} dias` }
    }
    return { acao: 'bloquear' }
  }

  return { acao: 'ignorar', motivo: 'evento sem ação' }
}
