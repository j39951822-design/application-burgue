interface UsuarioMinimo {
  email?: string | null
  email_confirmed_at?: string | null
}

/**
 * Só é super-admin quem tem o e-mail igual a NEXT_PUBLIC_SUPER_ADMIN_EMAIL
 * E com e-mail confirmado (evita que alguém se cadastre com o seu e-mail sem confirmar).
 * Funciona no middleware (Edge), em Server Components e em Server Actions.
 */
export function usuarioEhSuperAdmin(user: UsuarioMinimo | null | undefined): boolean {
  const permitido = process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL?.trim().toLowerCase()
  if (!permitido || !user?.email) return false
  return user.email.trim().toLowerCase() === permitido && !!user.email_confirmed_at
}
