import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import { hojeSaoPaulo } from '@/lib/cobranca'
import type { LojaResumo } from '@/types'
import CabecalhoSuperAdmin from '@/components/super-admin/CabecalhoSuperAdmin'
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
    .select('id, owner_id, nome, slug, whatsapp, created_at, assinatura_ativa, proximo_vencimento')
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
    proximo_vencimento: l.proximo_vencimento ?? null,
    email: emails.get(l.owner_id) ?? '',
  }))

  const total = resumo.length
  const ativas = resumo.filter((l) => l.assinatura_ativa).length
  const bloqueadas = total - ativas

  const numeros = [
    { rotulo: 'Total de lojas', valor: total, cor: 'text-stone-50' },
    { rotulo: 'Lojas ativas', valor: ativas, cor: 'text-green-400' },
    { rotulo: 'Lojas bloqueadas', valor: bloqueadas, cor: 'text-red-400' },
  ]

  return (
    <div className="min-h-dvh bg-stone-950 text-stone-100">
      <CabecalhoSuperAdmin />

      <main className="mx-auto max-w-6xl px-5 py-8">
        <h1 className="font-serif text-3xl font-bold text-stone-50">Lojas cadastradas</h1>
        <p className="mt-1 text-stone-400">
          Veja os números, crie lojas, monte o cardápio delas e ative ou bloqueie assinaturas.
        </p>

        {error ? (
          <p role="alert" className="mt-6 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
            Não foi possível carregar as lojas. Confira a variável SUPABASE_SERVICE_ROLE_KEY.
          </p>
        ) : (
          <>
            <dl className="mt-6 grid divide-y divide-stone-800 overflow-hidden rounded-2xl border border-stone-800 bg-stone-900/40 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {numeros.map((n) => (
                <div key={n.rotulo} className="px-6 py-5">
                  <dt className="text-sm text-stone-400">{n.rotulo}</dt>
                  <dd className={`mt-1 font-serif text-4xl font-bold tabular-nums ${n.cor}`}>{n.valor}</dd>
                </div>
              ))}
            </dl>

            <LojasTabela lojas={resumo} hoje={hojeSaoPaulo()} />
          </>
        )}
      </main>
    </div>
  )
}
