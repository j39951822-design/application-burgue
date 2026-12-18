-- =====================================================================
-- MIGRAÇÃO 003: Storage de imagens dos produtos + tela de loja suspensa
-- Rode no Supabase > SQL Editor DEPOIS da migration_002.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. BUCKET PÚBLICO "produtos"
--    - Público: as imagens abrem por URL direta, sem login
--    - Limite de 2 MB por arquivo e só JPG/PNG/WebP (o app já reduz as fotos antes de enviar)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'produtos',
  'produtos',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------
-- 2. POLÍTICAS DO STORAGE
--    Convenção de caminho: {loja_id}/{arquivo}.jpg
--    O dono só mexe na pasta da PRÓPRIA loja, então um dono nunca
--    consegue enviar nem apagar a imagem de outra hamburgueria.
-- ---------------------------------------------------------------------
drop policy if exists "produtos: leitura publica"          on storage.objects;
drop policy if exists "produtos: dono envia na propria pasta" on storage.objects;
drop policy if exists "produtos: dono apaga da propria pasta" on storage.objects;

-- Qualquer pessoa vê as imagens
create policy "produtos: leitura publica"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'produtos');

-- Dono autenticado envia, e só com assinatura ativa
create policy "produtos: dono envia na propria pasta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'produtos'
    and exists (
      select 1 from public.lojas l
      where l.owner_id = (select auth.uid())
        and l.assinatura_ativa
        and l.id::text = (storage.foldername(name))[1]
    )
  );

-- Dono autenticado apaga arquivos da própria pasta
create policy "produtos: dono apaga da propria pasta"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'produtos'
    and exists (
      select 1 from public.lojas l
      where l.owner_id = (select auth.uid())
        and l.id::text = (storage.foldername(name))[1]
    )
  );

-- (Não há policy de UPDATE de propósito: cada foto nova ganha um nome único.)

-- ---------------------------------------------------------------------
-- 3. LOJA SUSPENSA (tela amigável em /loja/[slug])
--    O público (anon) não enxerga lojas bloqueadas. Esta função devolve
--    SOMENTE nome e WhatsApp, e SOMENTE de lojas com assinatura inativa,
--    para a página mostrar "Cardápio temporariamente indisponível"
--    em vez de um 404.
-- ---------------------------------------------------------------------
create or replace function public.loja_suspensa_por_slug(p_slug text)
returns table (nome text, whatsapp text)
language sql
stable
security definer
set search_path = public
as $$
  select l.nome, l.whatsapp
  from public.lojas l
  where l.slug = lower(trim(p_slug))
    and l.assinatura_ativa = false
  limit 1;
$$;

grant execute on function public.loja_suspensa_por_slug(text) to anon, authenticated;
