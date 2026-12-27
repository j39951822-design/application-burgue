import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Flame, LogOut, ShieldCheck } from 'lucide-react'
import { getCobrancaDoDono, getContextoAdmin } from '@/lib/contexto-admin'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import { sair } from '@/lib/auth-actions'
import AssinaturaBloqueada from '@/components/admin/AssinaturaBloqueada'
import FaixaVencimento from '@/components/admin/FaixaVencimento'
import { botaoSecundario } from '@/components/ui/estilos'

export const metadata: Metadata = { title: 'Painel da loja | Cardápio digital' }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loja } = await getContextoAdmin()

  if (!user) redirect('/login')

  const superAdmin = usuarioEhSuperAdmin(user)
  const cobranca = loja?.assinatura_ativa ? await getCobrancaDoDono() : null

  // Conta sem loja (ex: a sua, de super-admin) não tem o que mostrar aqui
  if (!loja && superAdmin) redirect('/super-admin')

  return (
    <div className="min-h-dvh bg-stone-950 text-stone-100">
      <header className="sticky top-0 z-30 border-b border-stone-800/80 bg-stone-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-3 px-5">
          <Flame className="shrink-0 text-amber-500" size={22} aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-serif text-lg font-semibold text-stone-50">
            {loja?.nome ?? 'Painel da loja'}
          </span>

          {superAdmin && (
            <Link href="/super-admin" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-amber-400 hover:bg-stone-900">
              <ShieldCheck size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Super admin</span>
            </Link>
          )}

          <form action={sair}>
            <button type="submit" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-stone-400 hover:bg-stone-900 hover:text-stone-100">
              <LogOut size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </form>
        </div>
      </header>

      {!loja ? (
        <div className="mx-auto max-w-lg px-5 py-20 text-center">
          <h1 className="font-serif text-2xl font-bold text-stone-50">Nenhuma loja nesta conta</h1>
          <p className="mt-3 text-stone-400">
            Não encontramos uma hamburgueria ligada a este e-mail. Fale com o suporte para
            resolver.
          </p>
          <form action={sair} className="mt-6">
            <button type="submit" className={botaoSecundario}>Sair da conta</button>
          </form>
        </div>
      ) : loja.assinatura_ativa ? (
        <>
          {cobranca?.proximo_vencimento && (
            <FaixaVencimento
              nomeLoja={loja.nome}
              vencimento={cobranca.proximo_vencimento}
              linkPagamento={cobranca.link_pagamento}
            />
          )}
          {children}
        </>
      ) : (
        <AssinaturaBloqueada loja={loja} />
      )}
    </div>
  )
}
