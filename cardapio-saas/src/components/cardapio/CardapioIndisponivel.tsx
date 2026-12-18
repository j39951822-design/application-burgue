import { Flame, MessageCircle, UtensilsCrossed } from 'lucide-react'

interface Props {
  nome: string
  /** Somente dígitos com DDI. Ex: 5581999998888 */
  whatsapp: string
}

/**
 * Tela exibida em /loja/[slug] quando a assinatura da loja está inativa.
 * Fala só com o cliente final: não menciona assinatura nem cobrança.
 */
export default function CardapioIndisponivel({ nome, whatsapp }: Props) {
  const mensagem = `Olá! Tentei ver o cardápio de ${nome}, mas ele está indisponível. Podem me atender por aqui?`
  const link = `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensagem)}`

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-stone-950 px-5 py-12 text-stone-100">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.12),transparent_60%)]"
      />

      <div className="relative w-full max-w-md text-center">
        <Flame className="mx-auto mb-8 text-amber-500" size={26} aria-hidden="true" />

        <span className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-stone-800 bg-stone-900 text-amber-400">
          <UtensilsCrossed size={34} aria-hidden="true" />
        </span>

        <h1 className="font-serif text-3xl font-bold leading-tight tracking-tight text-stone-50 sm:text-4xl">
          Cardápio Temporariamente Indisponível
        </h1>

        <p className="mt-4 text-lg text-stone-300">Entre em contato com o estabelecimento.</p>
        <p className="mt-2 leading-relaxed text-stone-500">
          {nome} não está recebendo pedidos por este cardápio no momento.
        </p>

        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-flex h-14 items-center justify-center gap-2.5 rounded-full bg-green-600 px-8 text-base font-bold text-white transition hover:bg-green-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300"
        >
          <MessageCircle size={20} aria-hidden="true" />
          Falar com {nome} no WhatsApp
        </a>
      </div>
    </main>
  )
}
