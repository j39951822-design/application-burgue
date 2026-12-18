-- =====================================================================
-- MIGRAÇÃO 002: assinatura por loja + endurecimento de segurança
-- Rode no Supabase > SQL Editor DEPOIS do schema.sql
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Coluna de assinatura
--    DEFAULT true = toda loja nova começa ativa (período de teste).
--    Para novas lojas começarem BLOQUEADAS até você ativar, rode depois:
--    alter table public.lojas alter column assinatura_ativa set default false;
-- ---------------------------------------------------------------------
alter table public.lojas
  add column if not exists assinatura_ativa boolean not null default true;

-- ---------------------------------------------------------------------
-- 2. PRIVILÉGIOS POR COLUNA
--    Sem isto, o dono poderia se auto-ativar enviando
--    update lojas set assinatura_ativa = true pelo navegador.
--    Agora o dono só altera nome, whatsapp, taxa e status aberta/fechada.
--    Criar e apagar lojas só acontece pelo trigger e pelo super-admin (service_role).
-- ---------------------------------------------------------------------
revoke insert, update, delete on public.lojas from authenticated;
grant update (nome, whatsapp, taxa_entrega, aberta) on public.lojas to authenticated;

-- A policy de leitura do anon usa esta coluna
grant select (assinatura_ativa) on public.lojas to anon;

-- ---------------------------------------------------------------------
-- 3. POLICIES DE LOJAS
--    - Público (anon) só enxerga lojas com assinatura ativa
--    - Dono enxerga a própria loja mesmo bloqueada (para ver a tela de renovação)
--    - Dono só edita a própria loja enquanto a assinatura estiver ativa
-- ---------------------------------------------------------------------
drop policy if exists "lojas: leitura publica"         on public.lojas;
drop policy if exists "lojas: dono insere a propria"   on public.lojas;
drop policy if exists "lojas: dono apaga a propria"    on public.lojas;
drop policy if exists "lojas: dono atualiza a propria" on public.lojas;

create policy "lojas: anon le ativas"
  on public.lojas for select
  to anon
  using (assinatura_ativa);

create policy "lojas: autenticado le ativas ou a propria"
  on public.lojas for select
  to authenticated
  using (assinatura_ativa or owner_id = (select auth.uid()));

create policy "lojas: dono atualiza a propria"
  on public.lojas for update
  to authenticated
  using (owner_id = (select auth.uid()) and assinatura_ativa)
  with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 4. POLICIES DE CATEGORIAS E PRODUTOS
--    Leitura pública só de lojas ativas; escrita do dono só com assinatura ativa.
-- ---------------------------------------------------------------------
drop policy if exists "categorias: leitura publica"        on public.categorias;
drop policy if exists "categorias: dono gerencia as suas"  on public.categorias;
drop policy if exists "produtos: leitura publica"          on public.produtos;
drop policy if exists "produtos: dono gerencia os seus"    on public.produtos;

create policy "categorias: leitura publica de lojas ativas"
  on public.categorias for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.lojas l
      where l.id = categorias.loja_id and l.assinatura_ativa
    )
  );

create policy "categorias: dono gerencia as suas"
  on public.categorias for all
  to authenticated
  using (
    exists (
      select 1 from public.lojas l
      where l.id = categorias.loja_id
        and l.owner_id = (select auth.uid())
        and l.assinatura_ativa
    )
  )
  with check (
    exists (
      select 1 from public.lojas l
      where l.id = categorias.loja_id
        and l.owner_id = (select auth.uid())
        and l.assinatura_ativa
    )
  );

create policy "produtos: leitura publica de lojas ativas"
  on public.produtos for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.lojas l
      where l.id = produtos.loja_id and l.assinatura_ativa
    )
  );

create policy "produtos: dono gerencia os seus"
  on public.produtos for all
  to authenticated
  using (
    exists (
      select 1 from public.lojas l
      where l.id = produtos.loja_id
        and l.owner_id = (select auth.uid())
        and l.assinatura_ativa
    )
  )
  with check (
    exists (
      select 1 from public.lojas l
      where l.id = produtos.loja_id
        and l.owner_id = (select auth.uid())
        and l.assinatura_ativa
    )
  );
