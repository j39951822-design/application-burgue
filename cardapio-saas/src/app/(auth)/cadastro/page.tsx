import type { Metadata } from 'next'
import Link from 'next/link'
import AuthShell from '@/components/auth/AuthShell'
import CadastroForm from '@/components/auth/CadastroForm'

export const metadata: Metadata = { title: 'Criar conta | Cardápio digital' }

export default function CadastroPage() {
  return (
    <AuthShell
      titulo="Crie seu cardápio digital"
      subtitulo="Em poucos minutos sua hamburgueria recebe pedidos pelo WhatsApp."
      rodape={
        <>
          Já tem conta?{' '}
          <Link href="/login" className="font-semibold text-amber-400 hover:text-amber-300">
            Entrar
          </Link>
        </>
      }
    >
      <CadastroForm />
    </AuthShell>
  )
}
