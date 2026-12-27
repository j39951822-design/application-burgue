'use client'

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { ImageOff, ImagePlus, Loader2, Trash2, X } from 'lucide-react'
import type { AcoesLoja, Categoria, Produto } from '@/types'
import { createClient } from '@/lib/supabase/client'
import { textoParaNumero } from '@/lib/format'
import { prepararImagem, TIPOS_IMAGEM_ACEITOS } from '@/lib/imagem'
import { botaoIcone, botaoPrimario, botaoSecundario, campo } from '@/components/ui/estilos'

interface Props {
  /** Usado como pasta no Storage: produtos/{lojaId}/arquivo.jpg */
  lojaId: string
  categorias: Categoria[]
  /** undefined = criando um produto novo */
  produto?: Produto
  acoes: AcoesLoja
  onFechar: () => void
}

const ehUrlHttp = (valor: string) => /^https?:\/\//i.test(valor.trim())

export default function ProdutoModal({ lojaId, categorias, produto, acoes, onFechar }: Props) {
  const supabase = useMemo(() => createClient(), [])

  const [nome, setNome] = useState(produto?.nome ?? '')
  const [descricao, setDescricao] = useState(produto?.descricao ?? '')
  const [preco, setPreco] = useState(produto ? produto.preco.toFixed(2).replace('.', ',') : '')
  const [imagemUrl, setImagemUrl] = useState(produto?.imagem_url ?? '')
  const [categoriaId, setCategoriaId] = useState(produto?.categoria_id ?? categorias[0]?.id ?? '')
  const [disponivel, setDisponivel] = useState(produto?.disponivel ?? true)

  // Foto escolhida no aparelho: fica na memória e só vai para o Storage ao clicar em Salvar
  const [arquivo, setArquivo] = useState<Blob | null>(null)
  const [previaLocal, setPreviaLocal] = useState<string | null>(null)
  const [processandoFoto, setProcessandoFoto] = useState(false)
  const [erroFoto, setErroFoto] = useState<string | null>(null)
  const [urlComErro, setUrlComErro] = useState<string | null>(null)

  const [etapa, setEtapa] = useState<'parado' | 'enviando' | 'salvando'>('parado')
  const [erro, setErro] = useState<string | null>(null)

  const ocupado = etapa !== 'parado' || processandoFoto

  // Imagem mostrada na prévia: a foto escolhida ou, se não houver, a URL digitada
  const previa = previaLocal ?? (ehUrlHttp(imagemUrl) ? imagemUrl.trim() : null)
  const previaComErro = previa !== null && urlComErro === previa

  useEffect(() => {
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const aoPressionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', aoPressionar)
    return () => {
      document.body.style.overflow = overflowAnterior
      window.removeEventListener('keydown', aoPressionar)
    }
  }, [onFechar])

  // Libera da memória a prévia anterior quando ela troca ou o modal fecha
  useEffect(() => {
    return () => {
      if (previaLocal) URL.revokeObjectURL(previaLocal)
    }
  }, [previaLocal])

  async function escolherFoto(e: ChangeEvent<HTMLInputElement>) {
    const escolhido = e.target.files?.[0]
    e.target.value = '' // permite escolher a mesma foto de novo depois de remover
    if (!escolhido) return

    setErroFoto(null)
    setProcessandoFoto(true)
    try {
      const reduzida = await prepararImagem(escolhido)
      setArquivo(reduzida)
      setPreviaLocal(URL.createObjectURL(reduzida))
      setImagemUrl('') // a foto enviada passa a valer no lugar da URL
    } catch (err) {
      setErroFoto(err instanceof Error ? err.message : 'Não foi possível ler essa foto.')
    } finally {
      setProcessandoFoto(false)
    }
  }

  function removerFoto() {
    setArquivo(null)
    setPreviaLocal(null)
    setImagemUrl('')
    setErroFoto(null)
  }

  /** Super-admin: o servidor grava a foto (a pasta pertence ao dono da loja, não a quem está logado). */
  async function enviarPeloServidor(blob: Blob): Promise<{ url: string; caminho: string } | null> {
    if (!acoes.enviarFoto) return null
    const formData = new FormData()
    formData.append('foto', blob, 'foto.jpg')
    const r = await acoes.enviarFoto(formData)
    return r.ok ? { url: r.url, caminho: r.caminho } : null
  }

  /** Dono: grava direto do navegador na própria pasta (o RLS do Storage garante o isolamento). */
  async function enviarParaStorage(blob: Blob): Promise<{ url: string; caminho: string } | null> {
    const caminho = `${lojaId}/${crypto.randomUUID()}.jpg`
    const { error } = await supabase.storage.from('produtos').upload(caminho, blob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    })
    if (error) {
      console.error('upload', error)
      return null
    }
    const { data } = supabase.storage.from('produtos').getPublicUrl(caminho)
    return { url: data.publicUrl, caminho }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)

    const precoNumero = textoParaNumero(preco)
    if (!nome.trim()) return setErro('Informe o nome do produto.')
    if (Number.isNaN(precoNumero) || precoNumero < 0) return setErro('Informe um preço válido. Ex: 28,90')
    if (!categoriaId) return setErro('Escolha uma categoria.')
    if (imagemUrl.trim() && !ehUrlHttp(imagemUrl)) {
      return setErro('A URL da imagem deve começar com http:// ou https://')
    }

    let urlFinal = imagemUrl.trim()
    let caminhoEnviado: string | null = null

    if (arquivo) {
      setEtapa('enviando')
      const enviada = acoes.enviarFoto ? await enviarPeloServidor(arquivo) : await enviarParaStorage(arquivo)
      if (!enviada) {
        setEtapa('parado')
        return setErro('Não foi possível enviar a foto agora. Tente novamente.')
      }
      urlFinal = enviada.url
      caminhoEnviado = enviada.caminho
    }

    setEtapa('salvando')
    const r = await acoes.salvarProduto({
      id: produto?.id,
      categoria_id: categoriaId,
      nome,
      descricao,
      preco: precoNumero,
      imagem_url: urlFinal,
      disponivel,
    })

    if (r.ok) {
      onFechar()
      return
    }

    // Não salvou o produto: não deixa a foto órfã no Storage
    if (caminhoEnviado) {
      if (acoes.descartarFoto) await acoes.descartarFoto(caminhoEnviado)
      else await supabase.storage.from('produtos').remove([caminhoEnviado])
    }
    setEtapa('parado')
    setErro(r.erro)
  }

  const textoBotao =
    etapa === 'enviando' ? 'Enviando foto...' : etapa === 'salvando' ? 'Salvando...' : 'Salvar produto'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-produto">
      <button type="button" aria-label="Fechar" onClick={onFechar} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <form
        onSubmit={salvar}
        noValidate
        className="relative flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-3xl border border-stone-800 bg-stone-950 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
          <h2 id="titulo-produto" className="font-serif text-xl font-semibold text-stone-50">
            {produto ? 'Editar produto' : 'Novo produto'}
          </h2>
          <button type="button" onClick={onFechar} aria-label="Fechar" className={botaoIcone}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-5">
          <div>
            <label htmlFor="p-nome" className="mb-1.5 block text-sm font-medium text-stone-300">Nome</label>
            <input id="p-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={100} autoFocus placeholder="Ex: X-Bacon Artesanal" className={campo} />
          </div>

          <div>
            <label htmlFor="p-desc" className="mb-1.5 block text-sm font-medium text-stone-300">Descrição</label>
            <textarea id="p-desc" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={500} rows={3} placeholder="Ingredientes e detalhes do lanche" className={`${campo} resize-none`} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="p-preco" className="mb-1.5 block text-sm font-medium text-stone-300">Preço (R$)</label>
              <input id="p-preco" value={preco} onChange={(e) => setPreco(e.target.value)} inputMode="decimal" placeholder="Ex: 28,90" className={campo} />
            </div>
            <div>
              <label htmlFor="p-cat" className="mb-1.5 block text-sm font-medium text-stone-300">Categoria</label>
              <select id="p-cat" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className={campo}>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Foto do produto */}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-stone-300">Foto do produto</span>

            <div className="flex items-center gap-4">
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-stone-900">
                {previa && !previaComErro ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previa}
                    alt="Prévia da foto do produto"
                    onError={() => setUrlComErro(previa)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-stone-700">
                    <ImageOff size={28} aria-hidden="true" />
                  </div>
                )}
                {processandoFoto && (
                  <div className="absolute inset-0 flex items-center justify-center bg-stone-950/70">
                    <Loader2 size={24} className="animate-spin text-amber-400" aria-label="Preparando a foto" />
                  </div>
                )}
              </div>

              <div className="flex flex-col items-start gap-2">
                <label
                  className={`${botaoSecundario} cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber-300 ${
                    ocupado ? 'pointer-events-none opacity-50' : ''
                  }`}
                >
                  <ImagePlus size={16} aria-hidden="true" />
                  {previa ? 'Trocar foto' : 'Enviar foto'}
                  <input
                    type="file"
                    accept={TIPOS_IMAGEM_ACEITOS.join(',')}
                    onChange={escolherFoto}
                    disabled={ocupado}
                    className="sr-only"
                  />
                </label>

                {previa && (
                  <button
                    type="button"
                    onClick={removerFoto}
                    disabled={ocupado}
                    className="inline-flex items-center gap-1.5 rounded-lg px-1 py-1 text-sm text-stone-400 hover:text-red-400 disabled:opacity-50"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Remover foto
                  </button>
                )}
              </div>
            </div>

            <p className="mt-2 text-xs text-stone-500">
              JPG, PNG ou WebP. A foto é reduzida automaticamente para carregar rápido.
            </p>
            {erroFoto && <p role="alert" className="mt-1.5 text-sm text-red-400">{erroFoto}</p>}
            {previaComErro && (
              <p role="alert" className="mt-1.5 text-sm text-red-400">
                Não foi possível carregar essa imagem. Confira o endereço.
              </p>
            )}

            <div className="mt-4">
              <label htmlFor="p-img" className="mb-1.5 block text-sm font-medium text-stone-300">
                Ou use o endereço (URL) de uma imagem (opcional)
              </label>
              <input
                id="p-img"
                value={imagemUrl}
                onChange={(e) => setImagemUrl(e.target.value)}
                disabled={!!arquivo}
                inputMode="url"
                autoCapitalize="none"
                placeholder={arquivo ? 'A foto enviada será usada' : 'https://...'}
                className={campo}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 text-sm text-stone-300">
            <input type="checkbox" checked={disponivel} onChange={(e) => setDisponivel(e.target.checked)} className="h-5 w-5 accent-amber-500" />
            Produto disponível para pedido
          </label>

          {erro && (
            <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{erro}</p>
          )}
        </div>

        <div className="flex gap-3 border-t border-stone-800 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
          <button type="button" onClick={onFechar} disabled={etapa !== 'parado'} className={`${botaoSecundario} flex-1`}>Cancelar</button>
          <button type="submit" disabled={ocupado} className={`${botaoPrimario} flex-1`}>
            {etapa !== 'parado' && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {textoBotao}
          </button>
        </div>
      </form>
    </div>
  )
}
