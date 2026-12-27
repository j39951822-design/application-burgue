'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, RefreshCw, X } from 'lucide-react'
import { criarLojaComDono } from '@/app/super-admin/actions'
import { createClient } from '@/lib/supabase/client'
import { textoParaNumero } from '@/lib/format'
import {
  SLUG_REGEX,
  formatarWhatsapp,
  slugParcial,
  slugify,
  soDigitos,
  whatsappValido,
} from '@/lib/mascaras'
import { botaoIcone, botaoPrimario, botaoSecundario, campo } from '@/components/ui/estilos'

type StatusSlug = 'vazio' | 'invalido' | 'verificando' | 'disponivel' | 'indisponivel' | 'erro'

/** Senha aleatória de 12 caracteres, sem letras que se confundem (0/O, 1/l/I). */
function gerarSenha(): string {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = new Uint32Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join('')
}

export default function CriarLojaModal({ onFechar }: { onFechar: () => void }) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [nome, setNome] = useState('')
  const [slug, setSlug] = useState('')
  const [slugManual, setSlugManual] = useState(false)
  const [whatsapp, setWhatsapp] = useState('')
  const [taxa, setTaxa] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')

  const [statusSlug, setStatusSlug] = useState<StatusSlug>('vazio')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const slugFinal = slug.replace(/-+$/, '')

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

  // Verifica se o endereço está livre (com espera de 450 ms depois da última tecla)
  useEffect(() => {
    if (!slugFinal) {
      setStatusSlug('vazio')
      return
    }
    if (slugFinal.length < 3 || slugFinal.length > 60 || !SLUG_REGEX.test(slugFinal)) {
      setStatusSlug('invalido')
      return
    }

    setStatusSlug('verificando')
    let cancelado = false
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc('slug_disponivel', { p_slug: slugFinal })
      if (cancelado) return
      setStatusSlug(error ? 'erro' : data ? 'disponivel' : 'indisponivel')
    }, 450)

    return () => {
      cancelado = true
      clearTimeout(timer)
    }
  }, [slugFinal, supabase])

  function aoDigitarNome(valor: string) {
    setNome(valor)
    if (!slugManual) setSlug(slugify(valor))
  }

  function aoDigitarSlug(valor: string) {
    const limpo = slugParcial(valor)
    setSlug(limpo)
    setSlugManual(limpo !== '')
  }

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErroGeral(null)

    const whatsDigitos = soDigitos(whatsapp)
    const taxaNumero = textoParaNumero(taxa)
    const novos: Record<string, string> = {}

    if (nome.trim().length < 2) novos.nome = 'Informe o nome da loja.'
    if (statusSlug !== 'disponivel') novos.slug = 'Escolha um endereço disponível.'
    if (!whatsappValido(whatsDigitos)) novos.whatsapp = 'Informe o DDD e o número. Ex: (81) 99999-8888.'
    if (Number.isNaN(taxaNumero) || taxaNumero < 0) novos.taxa = 'Informe a taxa. Use 0 para entrega grátis.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) novos.email = 'Informe um e-mail válido.'
    if (senha.length < 8) novos.senha = 'A senha precisa ter pelo menos 8 caracteres.'

    setErros(novos)
    if (Object.keys(novos).length > 0) return

    setEnviando(true)
    const r = await criarLojaComDono({
      nome,
      slug: slugFinal,
      whatsapp: whatsDigitos,
      taxa_entrega: taxaNumero,
      email,
      senha,
    })

    if (r.ok) {
      // Leva direto para montar o cardápio da loja recém-criada
      router.push(`/super-admin/lojas/${r.lojaId}`)
      return
    }

    setEnviando(false)
    setErroGeral(r.erro)
  }

  const textoSlug: Record<StatusSlug, { texto: string; cor: string }> = {
    vazio: { texto: 'Gerado a partir do nome. Você pode editar.', cor: 'text-stone-500' },
    invalido: { texto: 'Use de 3 a 60 letras minúsculas, números e hífens.', cor: 'text-red-400' },
    verificando: { texto: 'Verificando disponibilidade...', cor: 'text-stone-400' },
    disponivel: { texto: `Disponível: /loja/${slugFinal}`, cor: 'text-green-400' },
    indisponivel: { texto: 'Esse endereço já está em uso.', cor: 'text-red-400' },
    erro: { texto: 'Não foi possível verificar agora.', cor: 'text-red-400' },
  }

  const icone =
    statusSlug === 'verificando' ? (
      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
    ) : statusSlug === 'disponivel' ? (
      <Check size={14} aria-hidden="true" />
    ) : null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-nova-loja">
      <button type="button" aria-label="Fechar" onClick={onFechar} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <form
        onSubmit={criar}
        noValidate
        className="relative flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-3xl border border-stone-800 bg-stone-950 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
          <h2 id="titulo-nova-loja" className="font-serif text-xl font-semibold text-stone-50">
            Criar nova loja
          </h2>
          <button type="button" onClick={onFechar} aria-label="Fechar" className={botaoIcone}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-5">
          <div>
            <label htmlFor="nl-nome" className="mb-1.5 block text-sm font-medium text-stone-300">Nome da loja</label>
            <input id="nl-nome" value={nome} onChange={(e) => aoDigitarNome(e.target.value)} maxLength={80} autoFocus placeholder="Ex: Pizzaria Bella Massa" className={campo} aria-invalid={!!erros.nome} />
            {erros.nome && <p className="mt-1.5 text-sm text-red-400">{erros.nome}</p>}
          </div>

          <div>
            <label htmlFor="nl-slug" className="mb-1.5 block text-sm font-medium text-stone-300">Endereço do cardápio</label>
            <div className="flex items-center rounded-xl border border-stone-700 bg-stone-900 focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/30">
              <span className="pl-4 text-stone-500">/loja/</span>
              <input
                id="nl-slug"
                value={slug}
                onChange={(e) => aoDigitarSlug(e.target.value)}
                autoCapitalize="none"
                spellCheck={false}
                placeholder="pizzaria-bella-massa"
                className="w-full bg-transparent py-3 pr-4 text-base text-stone-100 placeholder:text-stone-500 focus:outline-none"
                aria-describedby="nl-slug-status"
              />
            </div>
            <p id="nl-slug-status" aria-live="polite" className={`mt-1.5 flex items-center gap-1.5 text-sm ${textoSlug[statusSlug].cor}`}>
              {icone}
              {textoSlug[statusSlug].texto}
            </p>
            {erros.slug && statusSlug === 'disponivel' && <p className="mt-1 text-sm text-red-400">{erros.slug}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nl-whats" className="mb-1.5 block text-sm font-medium text-stone-300">WhatsApp com DDD</label>
              <input id="nl-whats" value={whatsapp} onChange={(e) => setWhatsapp(formatarWhatsapp(e.target.value))} inputMode="tel" placeholder="(81) 99999-8888" className={campo} aria-invalid={!!erros.whatsapp} />
              {erros.whatsapp && <p className="mt-1.5 text-sm text-red-400">{erros.whatsapp}</p>}
            </div>
            <div>
              <label htmlFor="nl-taxa" className="mb-1.5 block text-sm font-medium text-stone-300">Taxa de entrega (R$)</label>
              <input id="nl-taxa" value={taxa} onChange={(e) => setTaxa(e.target.value)} inputMode="decimal" placeholder="Ex: 6,00" className={campo} aria-invalid={!!erros.taxa} />
              {erros.taxa && <p className="mt-1.5 text-sm text-red-400">{erros.taxa}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="nl-email" className="mb-1.5 block text-sm font-medium text-stone-300">E-mail do dono</label>
            <input id="nl-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" placeholder="dono@loja.com" className={campo} aria-invalid={!!erros.email} />
            {erros.email && <p className="mt-1.5 text-sm text-red-400">{erros.email}</p>}
          </div>

          <div>
            <label htmlFor="nl-senha" className="mb-1.5 block text-sm font-medium text-stone-300">Senha inicial do dono</label>
            <div className="flex gap-2">
              <input
                id="nl-senha"
                type="text"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="Mínimo de 8 caracteres"
                className={campo}
                aria-invalid={!!erros.senha}
              />
              <button type="button" onClick={() => setSenha(gerarSenha())} className={`${botaoSecundario} shrink-0 px-4`} aria-label="Gerar senha aleatória">
                <RefreshCw size={16} aria-hidden="true" />
                Gerar
              </button>
            </div>
            <p className="mt-1.5 text-xs text-stone-500">
              A senha fica visível para você anotar e enviar ao lojista. Depois do envio, ela não pode ser consultada.
            </p>
            {erros.senha && <p className="mt-1 text-sm text-red-400">{erros.senha}</p>}
          </div>

          {erroGeral && (
            <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{erroGeral}</p>
          )}
        </div>

        <div className="flex gap-3 border-t border-stone-800 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
          <button type="button" onClick={onFechar} disabled={enviando} className={`${botaoSecundario} flex-1`}>Cancelar</button>
          <button type="submit" disabled={enviando || statusSlug === 'verificando'} className={`${botaoPrimario} flex-1`}>
            {enviando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            Criar loja
          </button>
        </div>
      </form>
    </div>
  )
}
