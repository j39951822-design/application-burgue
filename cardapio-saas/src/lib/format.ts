const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

/** Formata em reais com espaço comum (o Intl usa espaço não-quebrável, ruim para o WhatsApp). */
export function formatBRL(valor: number): string {
  return brl.format(valor).replace(/\u00a0/g, ' ')
}

/** Converte texto digitado pelo usuário ("100", "100,50", "R$ 100.50") em número. Retorna NaN se inválido. */
export function textoParaNumero(texto: string): number {
  const limpo = texto.replace(/[^\d,.]/g, '').replace(',', '.')
  if (limpo === '') return NaN
  return Number(limpo)
}
