import type { Metadata } from 'next'
import Link from 'next/link'
import AuthShell from '@/components/auth/AuthShell'
import LoginForm from '@/components/auth/LoginForm'

export const metadata: Metadata = { title: 'Entrar | Cardápio digital' }

interface PageProps {
  searchParams: Promise<{ next?: string }>
}

/** Só aceita caminhos internos (evita redirecionar o usuário para outro site). */
function destinoSeguro(valor?: string): string | null {
  if (!valor || !valor.startsWith('/') || valor.startsWith('//')) return null
  return valor
}

export default async function LoginPage({ searchParams }: PageProps) {
  const { next } = await searchParams

  return (
    <AuthShell
      titulo="Entrar no painel"
      subtitulo="Acesse o cardápio e os pedidos da sua hamburgueria."
      rodape={
        <>
          Ainda não tem conta?{' '}
          <Link href="/cadastro" className="font-semibold text-amber-400 hover:text-amber-300">
            Cadastre sua hamburgueria
          </Link>
        </>
      }
    >
      <LoginForm proximo={destinoSeguro(next)} />
    </AuthShell>
  )
}
