'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import { botaoPrimario, campo } from '@/components/ui/estilos'

export default function LoginForm({ proximo }: { proximo: string | null }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)

    const supabase = createClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    })

    if (error || !data.user) {
      setEnviando(false)
      setErro(
        error?.message === 'Email not confirmed'
          ? 'Confirme seu e-mail antes de entrar. Procure a mensagem na sua caixa de entrada.'
          : 'E-mail ou senha incorretos.'
      )
      return
    }

    const padrao = usuarioEhSuperAdmin(data.user) ? '/super-admin' : '/admin'
    router.replace(proximo ?? padrao)
    router.refresh()
  }

  return (
    <form onSubmit={entrar} className="space-y-5" noValidate>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-stone-300">
          E-mail
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="voce@suahamburgueria.com"
          className={campo}
          required
        />
      </div>

      <div>
        <label htmlFor="senha" className="mb-1.5 block text-sm font-medium text-stone-300">
          Senha
        </label>
        <input
          id="senha"
          type="password"
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className={campo}
          required
        />
      </div>

      {erro && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}

      <button type="submit" disabled={enviando || !email || !senha} className={`${botaoPrimario} w-full`}>
        {enviando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        Entrar
      </button>
    </form>
  )
}
