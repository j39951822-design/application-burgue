'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'
import { botaoPrimario, botaoSecundario, cartao } from '@/components/ui/estilos'

export default function LinkCardapio({ slug }: { slug: string }) {
  const [origem, setOrigem] = useState('')
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    setOrigem(window.location.origin)
  }, [])

  const caminho = `/loja/${slug}`
  const url = `${origem}${caminho}`

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Navegador sem permissão de área de transferência: deixa o usuário copiar na mão
      window.prompt('Copie o link do seu cardápio:', url)
    }
  }

  return (
    <section className={cartao} aria-labelledby="titulo-link">
      <h2 id="titulo-link" className="font-serif text-xl font-semibold text-stone-50">
        Link do seu cardápio
      </h2>
      <p className="mt-1 break-all rounded-xl bg-stone-950/60 px-4 py-3 text-sm text-amber-300">
        {url}
      </p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={copiar} className={botaoPrimario}>
          {copiado ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          {copiado ? 'Link copiado!' : 'Copiar link do meu cardápio'}
        </button>
        <a href={caminho} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
          <ExternalLink size={18} aria-hidden="true" />
          Abrir cardápio
        </a>
      </div>
    </section>
  )
}
