// Roda automaticamente antes do `next build` (script "prebuild" do package.json).
// Objetivo: nunca mais publicar o site "sem CSS" em silêncio. Se a configuração do Tailwind
// estiver desalinhada (versão x sintaxe do CSS x PostCSS), o build PARA aqui com a explicação.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const raiz = process.cwd()
const erros = []

const existe = (c) => existsSync(join(raiz, c))
const ler = (c) => readFileSync(join(raiz, c), 'utf8')

// 1. Versão instalada do Tailwind: este projeto usa a v3 (diretivas @tailwind + tailwind.config.ts)
let versao = null
try {
  versao = JSON.parse(ler('node_modules/tailwindcss/package.json')).version
  if (!versao.startsWith('3.')) {
    erros.push(
      `O Tailwind instalado é a versão ${versao}, mas este projeto foi feito para a v3.\n` +
        '   Correção: no package.json use "tailwindcss": "3.4.17" (sem @tailwindcss/postcss),\n' +
        '   apague package-lock.json e node_modules e rode npm install de novo.'
    )
  }
} catch {
  erros.push('O pacote "tailwindcss" não está instalado. Confira o devDependencies do package.json.')
}

// 2. Pacote da v4 não pode estar junto
try {
  const pkg = JSON.parse(ler('package.json'))
  const deps = { ...pkg.dependencies, ...pkg.devDependencies }
  if (deps['@tailwindcss/postcss']) {
    erros.push('O package.json tem "@tailwindcss/postcss" (plugin da v4). Remova-o: este projeto usa a v3.')
  }
} catch {
  erros.push('Não foi possível ler o package.json.')
}

// 3. globals.css precisa usar a sintaxe da v3
if (!existe('src/app/globals.css')) {
  erros.push('Falta o arquivo src/app/globals.css.')
} else {
  // Ignora comentários /* ... */ para não confundir texto explicativo com código
  const css = ler('src/app/globals.css').replace(/\/\*[\s\S]*?\*\//g, '')
  if (/@import\s+["']tailwindcss["']/.test(css)) {
    erros.push(
      'O src/app/globals.css usa a sintaxe da v4 (@import "tailwindcss").\n' +
        '   Substitua por:  @tailwind base;  @tailwind components;  @tailwind utilities;'
    )
  } else if (!css.includes('@tailwind base') || !css.includes('@tailwind utilities')) {
    erros.push('O src/app/globals.css precisa conter @tailwind base; @tailwind components; @tailwind utilities;')
  }
}

// 4. Exatamente UM arquivo de configuração do PostCSS, apontando para o plugin certo
const candidatosPostcss = [
  'postcss.config.mjs',
  'postcss.config.js',
  'postcss.config.cjs',
  'postcss.config.ts',
  '.postcssrc',
  '.postcssrc.json',
].filter(existe)

if (candidatosPostcss.length === 0) {
  erros.push('Falta o postcss.config.mjs na raiz do projeto (sem ele o Tailwind não gera CSS).')
} else if (candidatosPostcss.length > 1) {
  erros.push(
    `Há mais de um arquivo de configuração do PostCSS (${candidatosPostcss.join(', ')}). Deixe só o postcss.config.mjs.`
  )
} else {
  const conteudo = ler(candidatosPostcss[0])
  if (conteudo.includes('@tailwindcss/postcss') || !/tailwindcss/.test(conteudo)) {
    erros.push(
      `O ${candidatosPostcss[0]} não está no formato da v3. Use: plugins: { tailwindcss: {}, autoprefixer: {} }`
    )
  }
}

// 5. tailwind.config precisa existir e enxergar a pasta src
const configTailwind = ['tailwind.config.ts', 'tailwind.config.js', 'tailwind.config.mjs', 'tailwind.config.cjs'].find(existe)
if (!configTailwind) {
  erros.push('Falta o tailwind.config.ts na raiz do projeto.')
} else if (!ler(configTailwind).includes('./src/')) {
  erros.push(`O ${configTailwind} precisa ter content: ['./src/**/*.{ts,tsx}'] para achar as classes do projeto.`)
}

// 6. Uma pasta app/ (ou pages/) na RAIZ faz o Next.js ignorar src/app inteira
if (existe('src/app') && (existe('app') || existe('pages'))) {
  erros.push(
    'Existe uma pasta "app" (ou "pages") na raiz do repositório, e o Next.js passa a ignorar src/app.\n' +
      '   Apague a pasta app/ da raiz (sobra do create-next-app) e deixe só src/app.'
  )
}

// 7. O layout precisa importar o CSS global
if (existe('src/app/layout.tsx') && !/import\s+['"]\.\/globals\.css['"]/.test(ler('src/app/layout.tsx'))) {
  erros.push("O src/app/layout.tsx precisa ter a linha:  import './globals.css'")
}

if (erros.length > 0) {
  console.error('\n[verificar-tailwind] Configuração do Tailwind com problema:\n')
  erros.forEach((e, i) => console.error(`  ${i + 1}. ${e}\n`))
  console.error('O build foi interrompido para você não publicar o site sem estilos.\n')
  process.exit(1)
}

console.log(`[verificar-tailwind] OK: Tailwind ${versao}, globals.css, PostCSS e config alinhados.`)
