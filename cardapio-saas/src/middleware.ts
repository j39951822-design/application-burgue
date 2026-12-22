import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { usuarioEhSuperAdmin } from '@/lib/super-admin'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase/config'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getUser() valida o token no servidor do Supabase (getSession() não é confiável aqui)
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const caminho = request.nextUrl.pathname
  const rotaProtegida = caminho.startsWith('/admin') || caminho.startsWith('/super-admin')
  const rotaDeAuth = caminho === '/login' || caminho === '/cadastro'

  // Redireciona preservando os cookies de sessão renovados
  const redirecionar = (destino: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone()
    url.pathname = destino
    url.search = ''
    if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
    const resposta = NextResponse.redirect(url)
    response.cookies.getAll().forEach((c) => resposta.cookies.set(c))
    return resposta
  }

  if (!user && rotaProtegida) {
    return redirecionar('/login', { next: caminho })
  }

  if (user && caminho.startsWith('/super-admin') && !usuarioEhSuperAdmin(user)) {
    return redirecionar('/admin')
  }

  if (user && rotaDeAuth) {
    return redirecionar(usuarioEhSuperAdmin(user) ? '/super-admin' : '/admin')
  }

  return response
}

// Roda só onde importa: não pesa nas páginas públicas do cardápio
export const config = {
  matcher: ['/admin/:path*', '/super-admin/:path*', '/login', '/cadastro'],
}
