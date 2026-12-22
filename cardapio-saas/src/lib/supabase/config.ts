/**
 * Configuração pública do Supabase (URL do projeto + chave publicável).
 *
 * Estes dois valores são PÚBLICOS por design: já vão para o navegador de qualquer visitante e a
 * segurança dos dados vem das políticas de RLS do banco, não do sigilo da chave.
 * As variáveis de ambiente, quando definidas e não vazias, têm prioridade sobre os valores padrão.
 * Os padrões evitam que o build quebre com "supabaseUrl is required" se a variável não existir.
 *
 * NUNCA coloque aqui a chave service_role: ela é secreta e só vem de SUPABASE_SERVICE_ROLE_KEY.
 */
const URL_PADRAO = 'https://brbjtfqxwopxcjalfdlj.supabase.co'
const CHAVE_PUBLICAVEL_PADRAO = 'sb_publishable_xhsqaYubgbepADfxt5hhLA_PEkONlpv'

// O acesso precisa ser literal (process.env.NEXT_PUBLIC_...) para o Next.js embutir o valor no navegador
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || URL_PADRAO
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || CHAVE_PUBLICAVEL_PADRAO
