import { Lock, Mail, MessageCircle } from 'lucide-react'
import type { LojaAdmin } from '@/types'
import { botaoPrimario, botaoSecundario } from '@/components/ui/estilos'

export default function AssinaturaBloqueada({ loja }: { loja: LojaAdmin }) {
  const numero = (process.env.NEXT_PUBLIC_SUPORTE_WHATSAPP ?? '').replace(/\D/g, '')
  const email = process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL ?? ''
  const mensagem = `Olá! Quero renovar a assinatura do cardápio digital da loja ${loja.nome} (${loja.slug}).`

  const linkWhatsapp = numero ? `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}` : null
  const linkEmail = email
    ? `mailto:${email}?subject=${encodeURIComponent('Renovar assinatura')}&body=${encodeURIComponent(mensagem)}`
    : null

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-5 py-16 text-center">
      <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 text-amber-400">
        <Lock size={28} aria-hidden="true" />
      </span>
      <h1 className="font-serif text-3xl font-bold text-stone-50">Sua assinatura está inativa</h1>
      <p className="mt-3 leading-relaxed text-stone-400">
        O painel e o cardápio de <strong className="text-stone-200">{loja.nome}</strong> estão
        pausados. Seus produtos e categorias continuam salvos: assim que a assinatura for
        renovada, tudo volta a funcionar do jeito que você deixou.
      </p>

      <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        {linkWhatsapp && (
          <a href={linkWhatsapp} target="_blank" rel="noopener noreferrer" className={botaoPrimario}>
            <MessageCircle size={18} aria-hidden="true" />
            Renovar pelo WhatsApp
          </a>
        )}
        {linkEmail && (
          <a href={linkEmail} className={linkWhatsapp ? botaoSecundario : botaoPrimario}>
            <Mail size={18} aria-hidden="true" />
            Renovar por e-mail
          </a>
        )}
      </div>
    </div>
  )
}
