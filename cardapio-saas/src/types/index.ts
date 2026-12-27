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
  proximo_vencimento: string | null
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

/** Campos que podem ser editados em uma loja (o dono só usa aberta, taxa_entrega e whatsapp). */
export interface DadosLojaEditaveis {
  aberta?: boolean
  taxa_entrega?: number
  whatsapp?: string
  nome?: string
  slug?: string
}

export type ResultadoFoto =
  | { ok: true; url: string; caminho: string }
  | { ok: false; erro: string }

/**
 * Conjunto de ações que os componentes de cardápio (config, categorias, produtos) executam.
 * O painel do dono injeta as ações do dono; o super-admin injeta as ações administrativas
 * já "amarradas" ao id da loja escolhida. Assim o mesmo visual serve para os dois painéis.
 */
export interface AcoesLoja {
  atualizarLoja: (entrada: DadosLojaEditaveis) => Promise<ResultadoAcao>
  criarCategoria: (nome: string) => Promise<ResultadoAcao>
  renomearCategoria: (id: string, nome: string) => Promise<ResultadoAcao>
  excluirCategoria: (id: string) => Promise<ResultadoAcao>
  salvarProduto: (entrada: ProdutoInput) => Promise<ResultadoAcao>
  alternarDisponibilidade: (id: string, disponivel: boolean) => Promise<ResultadoAcao>
  excluirProduto: (id: string) => Promise<ResultadoAcao>
  /** Só no super-admin: envia a foto pelo servidor (o super-admin não é o dono da pasta no Storage). */
  enviarFoto?: (formData: FormData) => Promise<ResultadoFoto>
  descartarFoto?: (caminho: string) => Promise<ResultadoAcao>
}

export interface NovaLojaInput {
  nome: string
  slug: string
  whatsapp: string
  taxa_entrega: number
  email: string
  senha: string
}

export type ResultadoCriarLoja = { ok: true; lojaId: string } | { ok: false; erro: string }

/** O que o dono da loja pode ver da própria cobrança (vem da função minha_cobranca()). */
export interface Cobranca {
  proximo_vencimento: string | null
  link_pagamento: string | null
}

/** Campos de cobrança como o super-admin edita (texto vazio = limpar o campo). */
export interface DadosCobranca {
  proximo_vencimento: string
  link_pagamento: string
  cliente_cobranca_id: string
  assinatura_externa_id: string
}
