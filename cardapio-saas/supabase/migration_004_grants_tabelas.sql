-- =====================================================================
-- MIGRAÇÃO 004: permissões de tabela para os papéis da API do Supabase
-- Já aplicada no projeto brbjtfqxwopxcjalfdlj. Rode em projetos novos DEPOIS da 003.
--
-- Por quê: neste projeto, tabelas criadas por migração NÃO recebem SELECT/INSERT/UPDATE/DELETE
-- automaticamente para anon, authenticated e service_role (só permissões administrativas).
-- Sem estes GRANTs tudo falha com "permission denied for table ...", inclusive a service_role.
-- O RLS (migrações 001 e 002) continua decidindo QUEM vê e altera CADA linha.
-- =====================================================================

-- Super-admin (chave service_role, usada só em código de servidor)
grant select, insert, update, delete on public.lojas, public.categorias, public.produtos to service_role;

-- Dono logado: lê lojas (RLS: ativas ou a própria) e gerencia o próprio cardápio (RLS por loja).
-- Em lojas ele continua SEM insert/delete e só edita nome, whatsapp, taxa_entrega e aberta
-- (permissão por coluna da migração 002): nunca assinatura_ativa.
grant select on public.lojas to authenticated;
grant select, insert, update, delete on public.categorias, public.produtos to authenticated;

-- Visitante do cardápio público: só leitura (RLS limita a lojas com assinatura ativa).
-- Em lojas, apenas colunas públicas: owner_id nunca é exposto.
grant select on public.categorias, public.produtos to anon;
grant select (id, nome, slug, whatsapp, taxa_entrega, aberta, assinatura_ativa) on public.lojas to anon;
