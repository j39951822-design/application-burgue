import { Flame } from 'lucide-react'

interface Props {
  titulo: string
  subtitulo: string
  children: React.ReactNode
  rodape: React.ReactNode
}

export default function AuthShell({ titulo, subtitulo, children, rodape }: Props) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-stone-950 text-stone-100">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(245,158,11,0.16),transparent_55%)]"
      />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
        <Flame className="mb-5 text-amber-500" size={32} aria-hidden="true" />
        <h1 className="font-serif text-3xl font-bold tracking-tight text-stone-50">{titulo}</h1>
        <p className="mt-2 text-stone-400">{subtitulo}</p>

        <div className="mt-8">{children}</div>

        <p className="mt-8 text-center text-sm text-stone-400">{rodape}</p>
      </main>
    </div>
  )
}
