-- =====================================================================
-- CARDÁPIO DIGITAL MULTI-TENANT PARA HAMBURGUERIAS
-- Rode este script inteiro em: Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. FUNÇÃO UTILITÁRIA: atualiza o campo updated_at automaticamente
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. TABELA: lojas  (1 dono = 1 loja no MVP)
-- ---------------------------------------------------------------------
create table public.lojas (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null unique references auth.users (id) on delete cascade,
  nome          text not null
                  check (char_length(trim(nome)) between 2 and 80),
  slug          text not null unique
                  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
                         and char_length(slug) between 3 and 60),
  -- Somente dígitos, com DDI 55 + DDD + número. Ex: 5581999998888
  whatsapp      text not null
                  check (whatsapp ~ '^55[0-9]{10,11}$'),
  taxa_entrega  numeric(10,2) not null default 0
                  check (taxa_entrega >= 0),
  aberta        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger lojas_set_updated_at
  before update on public.lojas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 3. TABELA: categorias
-- ---------------------------------------------------------------------
create table public.categorias (
  id          uuid primary key default gen_random_uuid(),
  loja_id     uuid not null references public.lojas (id) on delete cascade,
  nome        text not null
                check (char_length(trim(nome)) between 1 and 60),
  ordem       integer not null default 0,
  created_at  timestamptz not null default now(),
  -- Necessário para a FK composta de produtos (garante que a categoria é da mesma loja)
  unique (id, loja_id)
);

create index categorias_loja_ordem_idx on public.categorias (loja_id, ordem);

-- ---------------------------------------------------------------------
-- 4. TABELA: produtos
-- ---------------------------------------------------------------------
create table public.produtos (
  id            uuid primary key default gen_random_uuid(),
  loja_id       uuid not null references public.lojas (id) on delete cascade,
  categoria_id  uuid not null,
  nome          text not null
                  check (char_length(trim(nome)) between 1 and 100),
  descricao     text check (descricao is null or char_length(descricao) <= 500),
  preco         numeric(10,2) not null check (preco >= 0),
  imagem_url    text check (imagem_url is null or imagem_url ~* '^https?://'),
  disponivel    boolean not null default true,
  ordem         integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- FK composta: impede cadastrar um produto numa categoria de OUTRA loja
  constraint produtos_categoria_da_mesma_loja
    foreign key (categoria_id, loja_id)
    references public.categorias (id, loja_id)
    on delete cascade
);

create index produtos_loja_categoria_idx on public.produtos (loja_id, categoria_id, ordem);

create trigger produtos_set_updated_at
  before update on public.produtos
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. ONBOARDING: cria a loja automaticamente ao cadastrar o usuário
--    Os dados vêm em supabase.auth.signUp({ options: { data: {...} } })
--    Funciona mesmo com confirmação de e-mail ligada (não depende de sessão).
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_whatsapp text;
begin
  -- Só cria loja se o cadastro veio do formulário de onboarding
  if new.raw_user_meta_data ? 'slug' then
    v_whatsapp := regexp_replace(coalesce(new.raw_user_meta_data ->> 'whatsapp', ''), '\D', '', 'g');

    -- Se o usuário digitou só DDD + número (10 ou 11 dígitos), adiciona o DDI do Brasil
    if char_length(v_whatsapp) <= 11 then
      v_whatsapp := '55' || v_whatsapp;
    end if;

    insert into public.lojas (owner_id, nome, slug, whatsapp, taxa_entrega)
    values (
      new.id,
      trim(new.raw_user_meta_data ->> 'nome'),
      lower(trim(new.raw_user_meta_data ->> 'slug')),
      v_whatsapp,
      coalesce(nullif(new.raw_user_meta_data ->> 'taxa_entrega', '')::numeric, 0)
    );
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 6. VERIFICAÇÃO DE SLUG DISPONÍVEL (usada no formulário de cadastro)
--    SECURITY DEFINER para funcionar mesmo sem login, sem expor a tabela.
-- ---------------------------------------------------------------------
create or replace function public.slug_disponivel(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.lojas where slug = lower(trim(p_slug))
  );
$$;

grant execute on function public.slug_disponivel(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.lojas      enable row level security;
alter table public.categorias enable row level security;
alter table public.produtos   enable row level security;

-- ===== LOJAS =====
-- Leitura pública (necessária para o cardápio /loja/[slug])
create policy "lojas: leitura publica"
  on public.lojas for select
  to anon, authenticated
  using (true);

-- O dono só cria/edita/apaga a PRÓPRIA loja
create policy "lojas: dono insere a propria"
  on public.lojas for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "lojas: dono atualiza a propria"
  on public.lojas for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "lojas: dono apaga a propria"
  on public.lojas for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- ===== CATEGORIAS =====
create policy "categorias: leitura publica"
  on public.categorias for select
  to anon, authenticated
  using (true);

create policy "categorias: dono gerencia as suas"
  on public.categorias for all
  to authenticated
  using (
    exists (
      select 1 from public.lojas l
      where l.id = categorias.loja_id
        and l.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.lojas l
      where l.id = categorias.loja_id
        and l.owner_id = (select auth.uid())
    )
  );

-- ===== PRODUTOS =====
create policy "produtos: leitura publica"
  on public.produtos for select
  to anon, authenticated
  using (true);

create policy "produtos: dono gerencia os seus"
  on public.produtos for all
  to authenticated
  using (
    exists (
      select 1 from public.lojas l
      where l.id = produtos.loja_id
        and l.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.lojas l
      where l.id = produtos.loja_id
        and l.owner_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------
-- 8. PRIVILÉGIOS (defesa em profundidade além do RLS)
--    - anon nunca escreve
--    - anon só enxerga colunas públicas de lojas (esconde owner_id)
-- ---------------------------------------------------------------------
revoke insert, update, delete on public.lojas, public.categorias, public.produtos from anon;

revoke select on public.lojas from anon;
grant  select (id, nome, slug, whatsapp, taxa_entrega, aberta) on public.lojas to anon;
