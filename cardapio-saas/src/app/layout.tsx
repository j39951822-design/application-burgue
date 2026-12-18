import type { Metadata, Viewport } from 'next'
import { Fraunces } from 'next/font/google'
import './globals.css'

// Fonte de destaque da landing page (as demais telas seguem usando a serifada padrão)
const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Cardápio digital para hamburguerias com pedidos no WhatsApp',
  description:
    'Crie o cardápio digital da sua hamburgueria e receba os pedidos prontos no WhatsApp, sem comissão por pedido.',
}

export const viewport: Viewport = {
  themeColor: '#0c0a09',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={fraunces.variable}>
      <body className="bg-stone-950 text-stone-100 antialiased">{children}</body>
    </html>
  )
}
