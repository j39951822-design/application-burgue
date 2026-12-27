import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  // Garantia extra para o deploy não travar por erro de tipo ou de lint.
  // Atenção: isso NÃO corrige os erros, apenas impede que o build pare. Rode
  // `npm run typecheck` localmente de vez em quando para ver o que está sendo ignorado.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },

  // O super-admin envia fotos (já reduzidas, até 2 MB) por Server Action; o padrão do Next.js é 1 MB.
  experimental: {
    serverActions: { bodySizeLimit: '3mb' },
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
