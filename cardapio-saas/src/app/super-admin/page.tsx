import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Flame, LogOut, Store } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import { sair } from '@/lib/auth-actions'
import type { LojaResumo } from '@/types'
import LojasTabela from '@/components/super-admin/LojasTabela'

export const metadata: Metadata = { title: 'Super admin | Cardápio digital' }
export const dynamic = 'force-dynamic'

export default async function SuperAdminPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')
  if (!usuarioEhSuperAdmin(user)) redirect('/admin')

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return (
      <main className="mx-auto max-w-lg bg-stone-950 px-5 py-24 text-center text-stone-100">
        <h1 className="font-serif text-2xl font-bold text-stone-50">Falta uma configuração</h1>
        <p className="mt-3 leading-relaxed text-stone-400">
          Para listar as lojas, cadastre a variável <code className="text-amber-400">SUPABASE_SERVICE_ROLE_KEY</code>{' '}
          na Vercel (Settings, Environment Variables) e faça um novo deploy.
        </p>
      </main>
    )
  }

  const admin = createAdminClient()

  const { data: lojas, error } = await admin
    .from('lojas')
    .select('id, owner_id, nome, slug, whatsapp, created_at, assinatura_ativa')
    .order('created_at', { ascending: false })

  // E-mail de cada dono (está na tabela auth.users, só acessível com service_role)
  const { data: lista } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const emails = new Map<string, string>(
    (lista?.users ?? []).map((u: { id: string; email?: string }): [string, string] => [
      u.id,
      u.email ?? '',
    ])
  )

  const resumo: LojaResumo[] = (lojas ?? []).map((l: LojaResumo & { owner_id: string }) => ({
    id: l.id,
    nome: l.nome,
    slug: l.slug,
    whatsapp: l.whatsapp,
    created_at: l.created_at,
    assinatura_ativa: l.assinatura_ativa,
    email: emails.get(l.owner_id) ?? '',
  }))

  return (
    <div className="min-h-dvh bg-stone-950 text-stone-100">
      <header className="border-b border-stone-800/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5">
          <Flame className="shrink-0 text-amber-500" size={22} aria-hidden="true" />
          <span className="flex-1 font-serif text-lg font-semibold text-stone-50">Super admin</span>

          <Link href="/admin" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-stone-400 hover:bg-stone-900 hover:text-stone-100">
            <Store size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Meu painel</span>
          </Link>
          <form action={sair}>
            <button type="submit" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-stone-400 hover:bg-stone-900 hover:text-stone-100">
              <LogOut size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8">
        <h1 className="font-serif text-3xl font-bold text-stone-50">Hamburguerias cadastradas</h1>
        <p className="mt-1 text-stone-400">Ative ou bloqueie assinaturas com um clique.</p>

        {error ? (
          <p role="alert" className="mt-6 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
            Não foi possível carregar as lojas. Confira a variável SUPABASE_SERVICE_ROLE_KEY.
          </p>
        ) : (
          <LojasTabela lojas={resumo} />
        )}
      </main>
    </div>
  )
}
