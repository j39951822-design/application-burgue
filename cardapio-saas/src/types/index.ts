export interface Loja {
  id: string
  nome: string
  slug: string
  /** Somente dígitos com DDI. Ex: 5581999998888 */
  whatsapp: string
  taxa_entrega: number
  aberta: boolean
}

export interface Categoria {
  id: string
  nome: string
  ordem: number
}

export interface Produto {
  id: string
  categoria_id: string
  nome: string
  descricao: string | null
  preco: number
  imagem_url: string | null
  disponivel: boolean
  ordem: number
}

export interface ItemCarrinho {
  produto: Produto
  quantidade: number
}

export type FormaPagamento = 'pix' | 'cartao' | 'dinheiro'

/** Loja como o dono (ou o super-admin) enxerga: inclui campos internos. */
export interface LojaAdmin extends Loja {
  assinatura_ativa: boolean
  created_at: string
}

/** Linha da tabela do super-admin. */
export interface LojaResumo {
  id: string
  nome: string
  slug: string
  whatsapp: string
  created_at: string
  assinatura_ativa: boolean
  email: string
}

export type ResultadoAcao = { ok: true } | { ok: false; erro: string }

export interface ProdutoInput {
  id?: string
  categoria_id: string
  nome: string
  descricao: string
  preco: number
  imagem_url: string
  disponivel: boolean
}
