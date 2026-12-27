import Link from 'next/link'
import { ArrowLeft, Flame, LogOut, Store } from 'lucide-react'
import { sair } from '@/lib/auth-actions'

interface Props {
  /** Se informado, mostra um link de voltar (ex: da página de uma loja para a lista) */
  voltarHref?: string
  voltarRotulo?: string
}

export default function CabecalhoSuperAdmin({ voltarHref, voltarRotulo = 'Voltar' }: Props) {
  const linkDiscreto =
    'inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-stone-400 hover:bg-stone-900 hover:text-stone-100'

  return (
    <header className="border-b border-stone-800/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5">
        <Flame className="shrink-0 text-amber-500" size={22} aria-hidden="true" />
        <span className="flex-1 font-serif text-lg font-semibold text-stone-50">Super admin</span>

        {voltarHref && (
          <Link href={voltarHref} className={linkDiscreto}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{voltarRotulo}</span>
          </Link>
        )}
        <Link href="/admin" className={linkDiscreto}>
          <Store size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Meu painel</span>
        </Link>
        <form action={sair}>
          <button type="submit" className={linkDiscreto}>
            <LogOut size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </form>
      </div>
    </header>
  )
}
