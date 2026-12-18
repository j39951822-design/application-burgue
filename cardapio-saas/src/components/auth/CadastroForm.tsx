'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, MailCheck, X } from 'lucide-react'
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
import { botaoPrimario, campo } from '@/components/ui/estilos'

type StatusSlug = 'vazio' | 'invalido' | 'verificando' | 'disponivel' | 'indisponivel' | 'erro'

export default function CadastroForm() {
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
  const [aguardandoConfirmacao, setAguardandoConfirmacao] = useState(false)

  // Slug sem hífen sobrando no final (o usuário pode estar no meio da digitação)
  const slugFinal = slug.replace(/-+$/, '')

  // Verificação em tempo real, com espera de 450 ms depois da última tecla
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

  async function cadastrar(e: FormEvent) {
    e.preventDefault()
    setErroGeral(null)

    const novos: Record<string, string> = {}
    const whatsDigitos = soDigitos(whatsapp)
    const taxaNumero = textoParaNumero(taxa)

    if (nome.trim().length < 2) novos.nome = 'Informe o nome da hamburgueria.'
    if (statusSlug !== 'disponivel') novos.slug = 'Escolha um endereço disponível para o seu cardápio.'
    if (!whatsappValido(whatsDigitos)) novos.whatsapp = 'Informe o DDD e o número. Ex: (81) 99999-8888.'
    if (Number.isNaN(taxaNumero) || taxaNumero < 0) {
      novos.taxa = 'Informe a taxa de entrega. Use 0 para entrega grátis.'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) novos.email = 'Informe um e-mail válido.'
    if (senha.length < 8) novos.senha = 'A senha precisa ter pelo menos 8 caracteres.'

    setErros(novos)
    if (Object.keys(novos).length > 0) return

    setEnviando(true)

    // Estes dados vão em raw_user_meta_data e o trigger handle_new_user cria a loja
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: senha,
      options: {
        data: {
          nome: nome.trim(),
          slug: slugFinal,
          whatsapp: whatsDigitos,
          taxa_entrega: Math.round(taxaNumero * 100) / 100,
        },
      },
    })

    if (error) {
      setEnviando(false)
      if (/already registered/i.test(error.message)) {
        setErros({ email: 'Este e-mail já tem cadastro. Tente entrar.' })
      } else if (/password/i.test(error.message)) {
        setErros({ senha: 'Senha muito fraca. Misture letras e números.' })
      } else {
        // Geralmente o slug foi ocupado por outra pessoa no mesmo instante
        setErroGeral(
          'Não foi possível criar a conta. O endereço do cardápio pode ter acabado de ser usado. Tente outro.'
        )
      }
      return
    }

    if (data.session) {
      router.replace('/admin')
      router.refresh()
      return
    }

    // Projeto com "Confirm email" ligado: a sessão só existe depois do clique no e-mail
    setEnviando(false)
    setAguardandoConfirmacao(true)
  }

  if (aguardandoConfirmacao) {
    return (
      <div className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6 text-center">
        <MailCheck className="mx-auto mb-3 text-amber-400" size={32} aria-hidden="true" />
        <h2 className="font-serif text-xl font-semibold text-stone-50">Confirme seu e-mail</h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-400">
          Enviamos um link para <strong className="text-stone-200">{email}</strong>. Depois de
          confirmar, é só entrar com seu e-mail e senha.
        </p>
      </div>
    )
  }

  const mensagemSlug: Record<StatusSlug, { texto: string; cor: string }> = {
    vazio: { texto: 'Escolha o endereço do seu cardápio.', cor: 'text-stone-500' },
    invalido: { texto: 'Use de 3 a 60 letras minúsculas, números e hífens.', cor: 'text-red-400' },
    verificando: { texto: 'Verificando disponibilidade...', cor: 'text-stone-400' },
    disponivel: { texto: `Disponível! Seu cardápio ficará em /loja/${slugFinal}`, cor: 'text-green-400' },
    indisponivel: { texto: 'Esse endereço já está em uso. Tente outro.', cor: 'text-red-400' },
    erro: { texto: 'Não foi possível verificar agora. Tente novamente.', cor: 'text-red-400' },
  }

  const iconeSlug =
    statusSlug === 'verificando' ? (
      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
    ) : statusSlug === 'disponivel' ? (
      <Check size={15} aria-hidden="true" />
    ) : statusSlug === 'invalido' || statusSlug === 'indisponivel' || statusSlug === 'erro' ? (
      <X size={15} aria-hidden="true" />
    ) : null

  return (
    <form onSubmit={cadastrar} className="space-y-5" noValidate>
      <div>
        <label htmlFor="nome" className="mb-1.5 block text-sm font-medium text-stone-300">
          Nome da hamburgueria
        </label>
        <input
          id="nome"
          value={nome}
          onChange={(e) => aoDigitarNome(e.target.value)}
          autoComplete="organization"
          placeholder="Ex: Burger do Zé"
          className={campo}
          aria-invalid={!!erros.nome}
        />
        {erros.nome && <p className="mt-1.5 text-sm text-red-400">{erros.nome}</p>}
      </div>

      <div>
        <label htmlFor="slug" className="mb-1.5 block text-sm font-medium text-stone-300">
          Endereço do cardápio
        </label>
        <div className="flex items-center rounded-xl border border-stone-700 bg-stone-900 focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/30">
          <span className="pl-4 text-stone-500">/loja/</span>
          <input
            id="slug"
            value={slug}
            onChange={(e) => aoDigitarSlug(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="burger-do-ze"
            className="w-full bg-transparent py-3 pr-4 text-base text-stone-100 placeholder:text-stone-500 focus:outline-none"
            aria-invalid={!!erros.slug}
            aria-describedby="slug-status"
          />
        </div>
        <p
          id="slug-status"
          aria-live="polite"
          className={`mt-1.5 flex items-center gap-1.5 text-sm ${mensagemSlug[statusSlug].cor}`}
        >
          {iconeSlug}
          {mensagemSlug[statusSlug].texto}
        </p>
        {erros.slug && statusSlug === 'disponivel' && (
          <p className="mt-1.5 text-sm text-red-400">{erros.slug}</p>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="whatsapp" className="mb-1.5 block text-sm font-medium text-stone-300">
            WhatsApp com DDD
          </label>
          <input
            id="whatsapp"
            value={whatsapp}
            onChange={(e) => setWhatsapp(formatarWhatsapp(e.target.value))}
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(81) 99999-8888"
            className={campo}
            aria-invalid={!!erros.whatsapp}
          />
          {erros.whatsapp && <p className="mt-1.5 text-sm text-red-400">{erros.whatsapp}</p>}
        </div>

        <div>
          <label htmlFor="taxa" className="mb-1.5 block text-sm font-medium text-stone-300">
            Taxa de entrega (R$)
          </label>
          <input
            id="taxa"
            value={taxa}
            onChange={(e) => setTaxa(e.target.value)}
            inputMode="decimal"
            placeholder="Ex: 6,00"
            className={campo}
            aria-invalid={!!erros.taxa}
          />
          {erros.taxa && <p className="mt-1.5 text-sm text-red-400">{erros.taxa}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-stone-300">
          E-mail
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          placeholder="voce@suahamburgueria.com"
          className={campo}
          aria-invalid={!!erros.email}
        />
        {erros.email && <p className="mt-1.5 text-sm text-red-400">{erros.email}</p>}
      </div>

      <div>
        <label htmlFor="senha" className="mb-1.5 block text-sm font-medium text-stone-300">
          Senha
        </label>
        <input
          id="senha"
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          autoComplete="new-password"
          placeholder="Mínimo de 8 caracteres"
          className={campo}
          aria-invalid={!!erros.senha}
        />
        {erros.senha && <p className="mt-1.5 text-sm text-red-400">{erros.senha}</p>}
      </div>

      {erroGeral && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erroGeral}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando || statusSlug === 'verificando'}
        className={`${botaoPrimario} w-full`}
      >
        {enviando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        Criar minha conta
      </button>
    </form>
  )
}
