import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Check,
  ChevronDown,
  Flame,
  ImagePlus,
  Link2,
  MessageCircle,
  Smartphone,
  ToggleRight,
  X,
} from 'lucide-react'

const marca = process.env.NEXT_PUBLIC_NOME_PRODUTO?.trim() || 'Cardápio Digital'
const whatsappContato = (process.env.NEXT_PUBLIC_SUPORTE_WHATSAPP ?? '').replace(/\D/g, '')

export const metadata: Metadata = {
  title: `${marca} | Cardápio digital para hamburguerias com pedidos no WhatsApp`,
  description:
    'Crie o cardápio digital da sua hamburgueria, compartilhe o link e receba cada pedido pronto no WhatsApp. Sem comissão por pedido.',
  openGraph: {
    title: `${marca} | Pedidos da sua hamburgueria direto no WhatsApp`,
    description: 'Cardápio digital elegante, painel fácil de usar e zero taxa por pedido.',
    type: 'website',
    locale: 'pt_BR',
  },
}

// Fonte de destaque definida no layout.tsx (Fraunces), com serifada de reserva
const display = '[font-family:var(--font-display),Georgia,serif]'

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300'
const ctaPrimario = `inline-flex h-14 items-center justify-center rounded-full bg-amber-500 px-8 text-base font-bold text-stone-950 transition hover:bg-amber-400 ${foco}`
const ctaSecundario = `inline-flex h-14 items-center justify-center rounded-full border border-stone-700 px-8 text-base font-semibold text-stone-100 transition hover:bg-stone-900 ${foco}`

const passos = [
  {
    titulo: 'Crie sua conta',
    texto:
      'Informe o nome da hamburgueria, escolha o endereço do seu cardápio, o WhatsApp que recebe os pedidos e a taxa de entrega.',
  },
  {
    titulo: 'Monte o cardápio',
    texto:
      'Cadastre categorias e produtos com foto, direto do celular. Mudou o preço ou o estoque acabou? Atualize em um toque.',
  },
  {
    titulo: 'Divulgue o link',
    texto:
      'Coloque o link na bio do Instagram, no status do WhatsApp ou onde seus clientes estiverem. Eles escolhem, preenchem e enviam.',
  },
]

const beneficios = [
  {
    Icone: MessageCircle,
    titulo: 'O pedido chega pronto no WhatsApp',
    texto:
      'Itens, valores, taxa de entrega, endereço, forma de pagamento e troco chegam organizados na conversa. Chega de anotar pedido na mão ou errar o endereço.',
  },
  {
    Icone: ToggleRight,
    titulo: 'Painel fácil de usar',
    texto:
      'Abra e feche a loja, marque um lanche como esgotado e mude preços pelo celular. Sem treinamento, sem planilha, sem depender de ninguém.',
  },
  {
    Icone: ImagePlus,
    titulo: 'Fotos que dão fome',
    texto:
      'Envie a foto do lanche direto da galeria ou da câmera. Ela é reduzida automaticamente para abrir rápido, até no 4G.',
  },
  {
    Icone: Smartphone,
    titulo: 'Feito para o celular do cliente',
    texto:
      'Um cardápio escuro e elegante, no estilo hamburgueria artesanal, que abre no navegador. Ninguém precisa baixar aplicativo nem criar conta.',
  },
]

const duvidas = [
  {
    pergunta: 'Preciso instalar algum aplicativo?',
    resposta:
      'Não. O cardápio abre no navegador do celular do cliente, e você gerencia tudo por um painel que funciona no celular e no computador.',
  },
  {
    pergunta: 'Meu cliente precisa criar conta para pedir?',
    resposta:
      'Não. Ele escolhe os itens, informa nome e endereço e envia o pedido pelo WhatsApp. Sem cadastro, sem senha.',
  },
  {
    pergunta: 'Como funciona o pagamento?',
    resposta:
      'O sistema não processa pagamentos. O cliente escolhe Pix, cartão ou dinheiro (com valor do troco) e essa informação vai junto na mensagem do pedido. O pagamento é combinado diretamente com você.',
  },
  {
    pergunta: 'Posso parar de receber pedidos por um tempo?',
    resposta:
      'Pode. Feche a loja com um toque no painel: o cardápio continua visível, mas ninguém consegue pedir até você abrir de novo.',
  },
]

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-stone-950 text-stone-100">
      {/* Topo */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className={`inline-flex items-center gap-2.5 rounded-lg ${foco}`}>
          <Flame className="text-amber-500" size={24} aria-hidden="true" />
          <span className={`${display} text-xl font-bold text-stone-50`}>{marca}</span>
        </Link>
        <Link
          href="/login"
          className={`rounded-full px-4 py-2 text-sm font-semibold text-stone-300 transition hover:bg-stone-900 hover:text-stone-50 ${foco}`}
        >
          Entrar
        </Link>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-24 pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:pt-16">
          <div>
            <h1
              className={`${display} text-4xl font-bold leading-[1.1] tracking-tight text-stone-50 sm:text-5xl lg:text-6xl`}
            >
              Sua hamburgueria recebendo pedidos pelo WhatsApp, sem pagar comissão por pedido
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone-300">
              Monte seu cardápio digital em minutos, mande o link para seus clientes e receba cada
              pedido pronto no seu WhatsApp, com itens, endereço, pagamento e troco.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/cadastro" className={ctaPrimario}>
                Criar Minha Loja Agora
              </Link>
              <Link href="/login" className={ctaSecundario}>
                Já tenho conta
              </Link>
            </div>

            <p className="mt-5 flex items-center gap-2 text-sm text-stone-500">
              <Check size={16} className="text-amber-500" aria-hidden="true" />
              Sem instalar nada. Funciona no celular do seu cliente.
            </p>
          </div>

          {/* Exemplo do pedido que chega no WhatsApp (mesmo formato que o sistema gera) */}
          <div
            role="img"
            aria-label="Exemplo de pedido recebido no WhatsApp: 2 X-Bacon Artesanal, 1 batata rústica e 2 refrigerantes, total de R$ 93,80, pagamento em dinheiro com troco para R$ 100,00."
            className="mx-auto w-full max-w-sm"
          >
            <div className="rounded-[2rem] border border-stone-800 bg-stone-900 p-3 shadow-2xl shadow-black/60">
              <div className="flex items-center gap-3 rounded-2xl bg-stone-950/70 px-4 py-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
                  <Flame size={20} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-stone-100">Burger do Zé</p>
                  <p className="text-xs text-stone-500">Novo pedido recebido</p>
                </div>
              </div>

              <div className="px-1 pb-1 pt-4">
                <div
                  aria-hidden="true"
                  className="rounded-2xl rounded-tl-md border border-emerald-800/40 bg-emerald-950 p-4 text-[0.8rem] leading-relaxed text-stone-100"
                >
                  <p className="font-bold">🍔 NOVO PEDIDO - Burger do Zé</p>
                  <p className="text-stone-500">━━━━━━━━━━━━━━━</p>
                  <p>
                    👤 <strong>Cliente:</strong> Marina Alves
                  </p>
                  <p>
                    📍 <strong>Endereço:</strong> Rua das Flores, 120, Centro
                  </p>
                  <p className="mt-3 font-bold">🧾 ITENS DO PEDIDO</p>
                  <p>▪️ 2x X-Bacon Artesanal - R$ 57,80</p>
                  <p>▪️ 1x Batata Rústica - R$ 18,00</p>
                  <p>▪️ 2x Refrigerante Lata - R$ 12,00</p>
                  <p className="text-stone-500">━━━━━━━━━━━━━━━</p>
                  <p>🛒 Subtotal: R$ 87,80</p>
                  <p>🛵 Entrega: R$ 6,00</p>
                  <p className="font-bold">💰 TOTAL: R$ 93,80</p>
                  <p className="mt-3">
                    💳 <strong>Pagamento:</strong> Dinheiro
                  </p>
                  <p>💵 Troco para: R$ 100,00 (devolver R$ 6,20)</p>
                  <p className="mt-1 text-right text-[0.7rem] text-stone-400">19:42</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section className="border-t border-stone-800/80 bg-stone-900/30">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className={`${display} max-w-2xl text-3xl font-bold text-stone-50 sm:text-4xl`}>
              Do cadastro ao primeiro pedido em três passos
            </h2>

            <ol className="mt-12 grid gap-10 md:grid-cols-3">
              {passos.map((passo, i) => (
                <li key={passo.titulo} className="border-t border-stone-700 pt-6">
                  <span className={`${display} text-5xl font-bold text-amber-500/80`} aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 text-xl font-semibold text-stone-50">{passo.titulo}</h3>
                  <p className="mt-2 leading-relaxed text-stone-400">{passo.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Benefícios */}
        <section className="mx-auto grid max-w-6xl gap-12 px-5 py-24 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <h2 className={`${display} text-3xl font-bold text-stone-50 sm:text-4xl`}>
              Tudo o que sua hamburgueria precisa para vender mais no digital
            </h2>
            <p className="mt-4 leading-relaxed text-stone-400">
              Sem complicação técnica e sem depender de aplicativo de terceiros no meio da sua
              relação com o cliente.
            </p>
          </div>

          <ul className="divide-y divide-stone-800">
            {beneficios.map(({ Icone, titulo, texto }) => (
              <li key={titulo} className="flex gap-5 py-7 first:pt-0">
                <span className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                  <Icone size={22} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-stone-50">{titulo}</h3>
                  <p className="mt-2 leading-relaxed text-stone-400">{texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Zero taxas */}
        <section className="border-y border-stone-800/80 bg-stone-900/30">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className={`${display} max-w-3xl text-3xl font-bold text-stone-50 sm:text-4xl`}>
              Quanto sobra no seu bolso a cada pedido?
            </h2>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              <div className="rounded-3xl border border-stone-800 p-7">
                <h3 className="text-lg font-semibold text-stone-300">Aplicativos de delivery</h3>
                <ul className="mt-5 space-y-4 text-stone-400">
                  {[
                    'Comissão cobrada sobre cada pedido',
                    'Taxas que vão reduzindo a sua margem',
                    'Você depende das regras e da visibilidade do aplicativo',
                  ].map((item) => (
                    <li key={item} className="flex gap-3">
                      <X size={20} className="mt-0.5 shrink-0 text-stone-600" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-3xl border border-amber-500/40 bg-amber-500/[0.06] p-7">
                <h3 className="text-lg font-semibold text-amber-300">Com {marca}</h3>
                <ul className="mt-5 space-y-4 text-stone-200">
                  {[
                    'Zero taxa por pedido: nenhuma comissão sobre suas vendas',
                    'Você paga apenas a assinatura do sistema',
                    'O pedido chega direto no seu WhatsApp, já com o contato do cliente',
                  ].map((item) => (
                    <li key={item} className="flex gap-3">
                      <Check size={20} className="mt-0.5 shrink-0 text-amber-400" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Dúvidas */}
        <section className="mx-auto max-w-3xl px-5 py-24">
          <h2 className={`${display} text-3xl font-bold text-stone-50 sm:text-4xl`}>
            Dúvidas frequentes
          </h2>

          <div className="mt-10 divide-y divide-stone-800 border-y border-stone-800">
            {duvidas.map((d) => (
              <details key={d.pergunta} className="group py-5">
                <summary
                  className={`flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg text-lg font-semibold text-stone-100 [&::-webkit-details-marker]:hidden ${foco}`}
                >
                  {d.pergunta}
                  <ChevronDown
                    size={20}
                    className="shrink-0 text-stone-500 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 leading-relaxed text-stone-400">{d.resposta}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Chamada final */}
        <section className="border-t border-stone-800/80">
          <div className="mx-auto max-w-3xl px-5 py-24 text-center">
            <Link2 className="mx-auto mb-5 text-amber-500" size={30} aria-hidden="true" />
            <h2 className={`${display} text-3xl font-bold text-stone-50 sm:text-5xl`}>
              Seu cardápio no ar em poucos minutos
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-stone-400">
              Crie sua loja, cadastre os lanches e comece a receber pedidos organizados no WhatsApp.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/cadastro" className={ctaPrimario}>
                Criar Minha Loja Agora
              </Link>
              <Link href="/login" className={ctaSecundario}>
                Já tenho conta
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-800/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-stone-500 sm:flex-row">
          <p className="flex items-center gap-2">
            <Flame size={16} className="text-amber-500" aria-hidden="true" />
            {marca}
          </p>
          <nav aria-label="Rodapé" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <Link href="/cadastro" className="hover:text-stone-300">Criar conta</Link>
            <Link href="/login" className="hover:text-stone-300">Entrar</Link>
            {whatsappContato && (
              <a
                href={`https://wa.me/${whatsappContato}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-stone-300"
              >
                Falar no WhatsApp
              </a>
            )}
          </nav>
        </div>
      </footer>
    </div>
  )
}
