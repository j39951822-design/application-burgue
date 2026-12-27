import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SLUG_REGEX, removerDDI, soDigitos, whatsappValido } from '@/lib/mascaras'
import type { DadosLojaEditaveis, ProdutoInput, ResultadoAcao, ResultadoFoto } from '@/types'

/**
 * Regras de negócio do cardápio (validação + gravação), compartilhadas entre:
 *  - o painel do dono (/admin), que passa o cliente autenticado dele (RLS como segunda barreira);
 *  - o super-admin, que passa o cliente service_role (ignora RLS).
 * Quem chama é responsável por AUTENTICAR e por descobrir o lojaId; nunca confie em lojaId vindo do navegador
 * sem conferir quem está pedindo.
 */
type Db = SupabaseClient

const falha = (erro: string): ResultadoAcao => ({ ok: false, erro })
export const ERRO_GENERICO = 'Não foi possível salvar agora. Tente novamente.'

// ---------------------------------------------------------------- FOTOS (Storage)

const MARCADOR_BUCKET = '/storage/v1/object/public/produtos/'
const TAMANHO_MAXIMO_FOTO = 2 * 1024 * 1024 // mesmo limite do bucket
const TIPOS_FOTO: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/**
 * Se a URL for de uma foto do NOSSO bucket e estiver na pasta desta loja, devolve o caminho
 * dentro do bucket. Qualquer outra URL (externa, de outra loja) devolve null e nunca é apagada.
 */
function caminhoNoBucket(url: string | null | undefined, lojaId: string): string | null {
  if (!url) return null
  const i = url.indexOf(MARCADOR_BUCKET)
  if (i === -1) return null

  let caminho: string
  try {
    caminho = decodeURIComponent(url.slice(i + MARCADOR_BUCKET.length).split('?')[0])
  } catch {
    return null
  }

  if (!caminho.startsWith(`${lojaId}/`) || caminho.includes('..')) return null
  return caminho
}

/** Limpeza "melhor esforço": se falhar, só registra o erro (a foto sobra, mas nada quebra). */
export async function removerFotosCom(db: Db, lojaId: string, urls: (string | null)[]) {
  const caminhos = urls
    .map((u) => caminhoNoBucket(u, lojaId))
    .filter((c): c is string => c !== null)
  if (caminhos.length === 0) return

  const { error } = await db.storage.from('produtos').remove(caminhos)
  if (error) console.error('removerFotosCom', error)
}

/** Descarta uma foto recém-enviada que acabou não sendo usada (só dentro da pasta da loja). */
export async function descartarFotoCom(db: Db, lojaId: string, caminho: string): Promise<ResultadoAcao> {
  if (typeof caminho !== 'string' || !caminho.startsWith(`${lojaId}/`) || caminho.includes('..')) {
    return falha('Caminho inválido.')
  }
  const { error } = await db.storage.from('produtos').remove([caminho])
  if (error) console.error('descartarFotoCom', error)
  return { ok: true }
}

/** Recebe a foto (já reduzida pelo navegador) e grava em produtos/{lojaId}/{uuid}.ext. */
export async function enviarFotoCom(db: Db, lojaId: string, formData: FormData): Promise<ResultadoFoto> {
  const arquivo = formData.get('foto')
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { ok: false, erro: 'Nenhuma foto recebida.' }
  }
  if (arquivo.size > TAMANHO_MAXIMO_FOTO) return { ok: false, erro: 'A foto deve ter até 2 MB.' }

  const extensao = TIPOS_FOTO[arquivo.type]
  if (!extensao) return { ok: false, erro: 'Use uma foto nos formatos JPG, PNG ou WebP.' }

  const caminho = `${lojaId}/${crypto.randomUUID()}.${extensao}`
  const { error } = await db.storage.from('produtos').upload(caminho, arquivo, {
    contentType: arquivo.type,
    cacheControl: '31536000',
    upsert: false,
  })

  if (error) {
    console.error('enviarFotoCom', error)
    return { ok: false, erro: 'Não foi possível enviar a foto agora. Tente novamente.' }
  }

  const { data } = db.storage.from('produtos').getPublicUrl(caminho)
  return { ok: true, url: data.publicUrl, caminho }
}

// ---------------------------------------------------------------- LOJA

export async function atualizarLojaCom(
  db: Db,
  lojaId: string,
  entrada: DadosLojaEditaveis
): Promise<ResultadoAcao> {
  const mudancas: Record<string, boolean | number | string> = {}

  if (entrada.aberta !== undefined) {
    if (typeof entrada.aberta !== 'boolean') return falha('Valor inválido para o status da loja.')
    mudancas.aberta = entrada.aberta
  }

  if (entrada.taxa_entrega !== undefined) {
    const taxa = Number(entrada.taxa_entrega)
    if (!Number.isFinite(taxa) || taxa < 0 || taxa > 9999) {
      return falha('Informe uma taxa de entrega entre 0 e 9.999.')
    }
    mudancas.taxa_entrega = Math.round(taxa * 100) / 100
  }

  if (entrada.whatsapp !== undefined) {
    const local = removerDDI(soDigitos(String(entrada.whatsapp)))
    if (!whatsappValido(local)) return falha('WhatsApp inválido. Informe o DDD e o número.')
    mudancas.whatsapp = `55${local}`
  }

  if (entrada.nome !== undefined) {
    const nome = String(entrada.nome).trim()
    if (nome.length < 2 || nome.length > 80) return falha('O nome deve ter de 2 a 80 caracteres.')
    mudancas.nome = nome
  }

  if (entrada.slug !== undefined) {
    const slug = String(entrada.slug).trim().toLowerCase()
    if (slug.length < 3 || slug.length > 60 || !SLUG_REGEX.test(slug)) {
      return falha('Endereço inválido. Use de 3 a 60 letras minúsculas, números e hífens.')
    }
    mudancas.slug = slug
  }

  if (Object.keys(mudancas).length === 0) return { ok: true }

  const { data, error } = await db.from('lojas').update(mudancas).eq('id', lojaId).select('id')

  if (error?.code === '23505') return falha('Esse endereço já está em uso por outra loja.')
  if (error || !data?.length) {
    console.error('atualizarLojaCom', error)
    return falha(ERRO_GENERICO)
  }

  return { ok: true }
}

// ---------------------------------------------------------- CATEGORIAS

function nomeCategoriaValido(nome: unknown): string | null {
  if (typeof nome !== 'string') return null
  const limpo = nome.trim()
  return limpo.length >= 1 && limpo.length <= 60 ? limpo : null
}

export async function criarCategoriaCom(db: Db, lojaId: string, nome: string): Promise<ResultadoAcao> {
  const nomeLimpo = nomeCategoriaValido(nome)
  if (!nomeLimpo) return falha('Informe um nome de até 60 caracteres.')

  const { data: ultima } = await db
    .from('categorias')
    .select('ordem')
    .eq('loja_id', lojaId)
    .order('ordem', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { error } = await db
    .from('categorias')
    .insert({ loja_id: lojaId, nome: nomeLimpo, ordem: (ultima?.ordem ?? -1) + 1 })

  if (error) {
    console.error('criarCategoriaCom', error)
    return falha(ERRO_GENERICO)
  }
  return { ok: true }
}

export async function renomearCategoriaCom(
  db: Db,
  lojaId: string,
  id: string,
  nome: string
): Promise<ResultadoAcao> {
  const nomeLimpo = nomeCategoriaValido(nome)
  if (!nomeLimpo) return falha('Informe um nome de até 60 caracteres.')

  const { data, error } = await db
    .from('categorias')
    .update({ nome: nomeLimpo })
    .eq('id', id)
    .eq('loja_id', lojaId)
    .select('id')

  if (error || !data?.length) {
    console.error('renomearCategoriaCom', error)
    return falha(ERRO_GENERICO)
  }
  return { ok: true }
}

/** Atenção: os produtos da categoria são apagados junto (ON DELETE CASCADE), e as fotos também. */
export async function excluirCategoriaCom(db: Db, lojaId: string, id: string): Promise<ResultadoAcao> {
  const { data: afetados } = await db
    .from('produtos')
    .select('imagem_url')
    .eq('categoria_id', id)
    .eq('loja_id', lojaId)

  const { error } = await db.from('categorias').delete().eq('id', id).eq('loja_id', lojaId)

  if (error) {
    console.error('excluirCategoriaCom', error)
    return falha('Não foi possível excluir a categoria.')
  }

  await removerFotosCom(
    db,
    lojaId,
    (afetados ?? []).map((p: { imagem_url: string | null }) => p.imagem_url)
  )
  return { ok: true }
}

// ------------------------------------------------------------ PRODUTOS

export async function salvarProdutoCom(
  db: Db,
  lojaId: string,
  entrada: ProdutoInput
): Promise<ResultadoAcao> {
  const nome = String(entrada.nome ?? '').trim()
  const descricao = String(entrada.descricao ?? '').trim()
  const imagem = String(entrada.imagem_url ?? '').trim()
  const preco = Number(entrada.preco)

  if (nome.length < 1 || nome.length > 100) return falha('O nome deve ter de 1 a 100 caracteres.')
  if (descricao.length > 500) return falha('A descrição pode ter no máximo 500 caracteres.')
  if (!Number.isFinite(preco) || preco < 0 || preco > 99999.99) return falha('Informe um preço válido.')
  if (imagem && (!/^https?:\/\//i.test(imagem) || imagem.length > 2000)) {
    return falha('A URL da imagem deve começar com http:// ou https://')
  }
  if (typeof entrada.categoria_id !== 'string' || !entrada.categoria_id) {
    return falha('Escolha uma categoria.')
  }

  const dados = {
    categoria_id: entrada.categoria_id,
    nome,
    descricao: descricao || null,
    preco: Math.round(preco * 100) / 100,
    imagem_url: imagem || null,
    disponivel: Boolean(entrada.disponivel),
  }

  if (entrada.id) {
    const { data: anterior } = await db
      .from('produtos')
      .select('imagem_url')
      .eq('id', entrada.id)
      .eq('loja_id', lojaId)
      .maybeSingle()

    const { data, error } = await db
      .from('produtos')
      .update(dados)
      .eq('id', entrada.id)
      .eq('loja_id', lojaId)
      .select('id')

    if (error?.code === '23503') return falha('Categoria inválida.')
    if (error || !data?.length) {
      console.error('salvarProdutoCom/update', error)
      return falha(ERRO_GENERICO)
    }

    // Trocou ou removeu a foto: apaga a antiga do Storage
    if (anterior?.imagem_url && anterior.imagem_url !== dados.imagem_url) {
      await removerFotosCom(db, lojaId, [anterior.imagem_url])
    }
  } else {
    const { data: ultimo } = await db
      .from('produtos')
      .select('ordem')
      .eq('loja_id', lojaId)
      .order('ordem', { ascending: false })
      .limit(1)
      .maybeSingle()

    const { error } = await db
      .from('produtos')
      .insert({ ...dados, loja_id: lojaId, ordem: (ultimo?.ordem ?? -1) + 1 })

    if (error?.code === '23503') return falha('Categoria inválida.')
    if (error) {
      console.error('salvarProdutoCom/insert', error)
      return falha(ERRO_GENERICO)
    }
  }

  return { ok: true }
}

export async function alternarDisponibilidadeCom(
  db: Db,
  lojaId: string,
  id: string,
  disponivel: boolean
): Promise<ResultadoAcao> {
  const { data, error } = await db
    .from('produtos')
    .update({ disponivel: Boolean(disponivel) })
    .eq('id', id)
    .eq('loja_id', lojaId)
    .select('id')

  if (error || !data?.length) {
    console.error('alternarDisponibilidadeCom', error)
    return falha(ERRO_GENERICO)
  }
  return { ok: true }
}

export async function excluirProdutoCom(db: Db, lojaId: string, id: string): Promise<ResultadoAcao> {
  const { data: produto } = await db
    .from('produtos')
    .select('imagem_url')
    .eq('id', id)
    .eq('loja_id', lojaId)
    .maybeSingle()

  const { error } = await db.from('produtos').delete().eq('id', id).eq('loja_id', lojaId)

  if (error) {
    console.error('excluirProdutoCom', error)
    return falha('Não foi possível excluir o produto.')
  }

  await removerFotosCom(db, lojaId, [produto?.imagem_url ?? null])
  return { ok: true }
}
