export const TIPOS_IMAGEM_ACEITOS = ['image/jpeg', 'image/png', 'image/webp']

const TAMANHO_MAXIMO_ORIGINAL = 15 * 1024 * 1024 // 15 MB (fotos de celular costumam ter 3 a 8 MB)
const TAMANHO_MAXIMO_FINAL = 2 * 1024 * 1024 // mesmo limite do bucket
const LADO_MAXIMO = 1200 // px
const QUALIDADE_JPEG = 0.85

interface ImagemDecodificada {
  fonte: CanvasImageSource
  largura: number
  altura: number
  liberar: () => void
}

async function decodificar(arquivo: File): Promise<ImagemDecodificada> {
  // Caminho preferido: respeita a rotação da foto (EXIF) que o celular grava
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
      return {
        fonte: bitmap,
        largura: bitmap.width,
        altura: bitmap.height,
        liberar: () => bitmap.close(),
      }
    } catch {
      // Navegador sem suporte à opção: cai no caminho alternativo abaixo
    }
  }

  const url = URL.createObjectURL(arquivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return {
      fonte: img,
      largura: img.naturalWidth,
      altura: img.naturalHeight,
      liberar: () => URL.revokeObjectURL(url),
    }
  } catch {
    URL.revokeObjectURL(url)
    throw new Error('Não foi possível abrir essa foto. Tente outra.')
  }
}

/**
 * Valida, reduz (lado maior de 1200 px) e converte a foto para JPEG.
 * Uma foto de 6 MB vira algo em torno de 200 a 400 KB, ideal para carregar rápido no 4G.
 */
export async function prepararImagem(arquivo: File): Promise<Blob> {
  if (!TIPOS_IMAGEM_ACEITOS.includes(arquivo.type)) {
    throw new Error('Use uma foto nos formatos JPG, PNG ou WebP.')
  }
  if (arquivo.size > TAMANHO_MAXIMO_ORIGINAL) {
    throw new Error('A foto é muito grande. Escolha uma de até 15 MB.')
  }

  const { fonte, largura, altura, liberar } = await decodificar(arquivo)

  try {
    const escala = Math.min(1, LADO_MAXIMO / Math.max(largura, altura))
    const w = Math.max(1, Math.round(largura * escala))
    const h = Math.max(1, Math.round(altura * escala))

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Seu navegador não conseguiu processar a foto.')

    // Fundo branco: PNG com transparência não vira preto ao converter para JPEG
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(fonte, 0, 0, w, h)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', QUALIDADE_JPEG)
    )

    if (!blob) throw new Error('Não foi possível preparar a foto. Tente outra.')
    if (blob.size > TAMANHO_MAXIMO_FINAL) {
      throw new Error('Não foi possível reduzir essa foto o bastante. Tente outra.')
    }
    return blob
  } finally {
    liberar()
  }
}
