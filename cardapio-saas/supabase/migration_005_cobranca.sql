-- =====================================================================
-- MIGRAÇÃO 005: cobrança recorrente (mensalidade) por loja
-- Rode no Supabase > SQL Editor DEPOIS da migration_004.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. COLUNAS DE COBRANÇA (todas opcionais)
-- ---------------------------------------------------------------------
alter table public.lojas
  add column if not exists proximo_vencimento     date,
  add column if not exists link_pagamento         text,
  add column if not exists cliente_cobranca_id    text,
  add column if not exists assinatura_externa_id  text;

alter table public.lojas
  drop constraint if exists lojas_link_pagamento_valido,
  add constraint lojas_link_pagamento_valido
    check (link_pagamento is null or (link_pagamento ~* '^https?://' and char_length(link_pagamento) <= 2000));

-- O webhook localiza a loja por estes IDs: não podem apontar para duas lojas ao mesmo tempo
create unique index if not exists lojas_cliente_cobranca_id_uidx
  on public.lojas (cliente_cobranca_id) where cliente_cobranca_id is not null;
create unique index if not exists lojas_assinatura_externa_id_uidx
  on public.lojas (assinatura_externa_id) where assinatura_externa_id is not null;

-- ---------------------------------------------------------------------
-- 2. SOMENTE service_role ALTERA ESTAS COLUNAS
--    O UPDATE do papel authenticated já é por coluna (nome, whatsapp, taxa_entrega, aberta,
--    migração 002): as colunas novas NÃO entram nessa lista. Confira no fim deste arquivo.
--
--    LEITURA: o SELECT de authenticated era da tabela inteira (migração 004) e, com o RLS atual,
--    qualquer lojista logado leria as colunas de OUTRAS lojas ativas, incluindo links de pagamento e
--    IDs de cobrança. Por isso o SELECT passa a ser por coluna, SEM as colunas de cobrança.
--    O dono lê a cobrança dele pela função minha_cobranca() abaixo.
-- ---------------------------------------------------------------------
revoke select on public.lojas from authenticated;
grant select (id, owner_id, nome, slug, whatsapp, taxa_entrega, aberta, assinatura_ativa, created_at, updated_at)
  on public.lojas to authenticated;

-- (anon continua com o SELECT por coluna da migração 004: as colunas novas não são públicas)

-- ---------------------------------------------------------------------
-- 3. LEITURA DA PRÓPRIA COBRANÇA (faixa de vencimento no /admin)
-- ---------------------------------------------------------------------
create or replace function public.minha_cobranca()
returns table (proximo_vencimento date, link_pagamento text)
language sql
stable
security definer
set search_path = public
as $$
  select l.proximo_vencimento, l.link_pagamento
  from public.lojas l
  where l.owner_id = (select auth.uid())
  limit 1;
$$;

revoke all on function public.minha_cobranca() from public, anon;
grant execute on function public.minha_cobranca() to authenticated;
