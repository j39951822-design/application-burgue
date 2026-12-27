'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { alternarAssinatura } from '@/app/super-admin/actions'

export default function AssinaturaLojaBotao({ lojaId, ativa }: { lojaId: string; ativa: boolean }) {
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function alternar() {
    setErro(null)
    setOcupado(true)
    const r = await alternarAssinatura(lojaId, !ativa)
    setOcupado(false)
    if (!r.ok) setErro(r.erro)
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
            ativa
              ? 'border-green-500/40 bg-green-500/10 text-green-400'
              : 'border-red-500/40 bg-red-500/10 text-red-400'
          }`}
        >
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${ativa ? 'bg-green-400' : 'bg-red-400'}`} />
          Assinatura {ativa ? 'ativa' : 'bloqueada'}
        </span>

        <button
          type="button"
          onClick={alternar}
          disabled={ocupado}
          className={`inline-flex h-9 min-w-28 items-center justify-center gap-2 rounded-full px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-50 ${
            ativa
              ? 'border border-red-500/50 text-red-400 hover:bg-red-500/10'
              : 'bg-green-600 text-white hover:bg-green-500'
          }`}
        >
          {ocupado && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          {ativa ? 'Bloquear' : 'Ativar'}
        </button>
      </div>
      {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
    </div>
  )
}
