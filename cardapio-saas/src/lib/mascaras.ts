export const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/

export const soDigitos = (valor: string) => valor.replace(/\D/g, '')

const semAcentos = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** "Burger do Zé!" vira "burger-do-ze" (usado ao gerar o slug a partir do nome). */
export function slugify(texto: string): string {
  return semAcentos(texto)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** Sanitiza enquanto o usuário digita o slug (permite hífen no final para continuar digitando). */
export function slugParcial(texto: string): string {
  return semAcentos(texto)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+/, '')
    .slice(0, 60)
}

/** Máscara (81) 99999-8888 aplicada enquanto digita. */
export function formatarWhatsapp(valor: string): string {
  const d = soDigitos(valor).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

/** Valida DDD + número (fixo com 8 dígitos ou celular com 9 dígitos começando em 9). Sem o 55. */
export function whatsappValido(digitosSemDDI: string): boolean {
  return /^[1-9][1-9](9\d{8}|\d{8})$/.test(digitosSemDDI)
}

/** Remove o 55 se vier junto (12 ou 13 dígitos) e devolve só DDD + número. */
export function removerDDI(digitos: string): string {
  return digitos.startsWith('55') && digitos.length > 11 ? digitos.slice(2) : digitos
}

/** Converte "5581999998888" (como está no banco) em "(81) 99999-8888". */
export function whatsappParaExibicao(armazenado: string): string {
  return formatarWhatsapp(removerDDI(soDigitos(armazenado)))
}

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
