# Menu Burger SaaS

Cardápio digital multi-tenant com pedidos via WhatsApp para hamburguerias.
Next.js 15 (App Router) + Tailwind CSS 3 + Lucide Icons + Supabase (Auth, Postgres, Storage).

## Rotas

| Rota | O que é |
|---|---|
| `/` | Landing page comercial |
| `/cadastro` e `/login` | Cadastro self-service e login do dono da hamburgueria |
| `/admin` | Painel do dono (loja, categorias, produtos, fotos) |
| `/super-admin` | Seu painel: lista as lojas e ativa/bloqueia assinaturas |
| `/loja/[slug]` | Cardápio público (ou tela de "indisponível" se a assinatura estiver inativa) |

## Banco de dados (Supabase)

Os três scripts estão em `supabase/` e devem rodar nesta ordem (se ainda não rodou):

1. `schema.sql` cria `lojas`, `categorias`, `produtos`, RLS e o trigger de cadastro
2. `migration_002_assinatura.sql` adiciona `assinatura_ativa` e fecha brechas de segurança
3. `migration_003_storage_e_suspensao.sql` cria o bucket público `produtos` e a função das lojas suspensas

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha os valores
npm run dev
```

Abra http://localhost:3000

## Deploy na Vercel

1. Suba esta pasta para um repositório no GitHub (o `package.json` deve ficar na raiz do repositório).
2. Na Vercel: **Add New > Project**, importe o repositório. O framework Next.js é detectado sozinho.
3. Antes de clicar em Deploy, cadastre as variáveis em **Environment Variables**:

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | (opcional) Já tem padrão em `src/lib/supabase/config.ts`; defina só para usar outro projeto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | (opcional) Idem: chave publicável, já com padrão em `config.ts` |
| `SUPABASE_SERVICE_ROLE_KEY` | Mesma tela, chave `service_role` (secreta, nunca com `NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_SUPER_ADMIN_EMAIL` | O e-mail da SUA conta de dono do SaaS |
| `NEXT_PUBLIC_SUPORTE_WHATSAPP` | Seu WhatsApp com 55 + DDD, só dígitos (botão "Renovar assinatura") |
| `NEXT_PUBLIC_NOME_PRODUTO` | (opcional) Nome comercial exibido na landing page |

As variáveis `NEXT_PUBLIC_*` são embutidas no momento do build: se mudar alguma, faça um novo deploy.

4. Depois do deploy, no Supabase, em **Authentication > URL Configuration**, coloque a URL da Vercel
   em *Site URL* (e em *Redirect URLs*, se usar confirmação de e-mail).
5. Em **Authentication > Providers > Email**, desligue **Confirm email** se quiser que o cadastro
   entre direto no `/admin`. Com a confirmação ligada, o formulário avisa para confirmar o e-mail.
6. Crie a sua conta em `/cadastro` usando o e-mail de `NEXT_PUBLIC_SUPER_ADMIN_EMAIL`.
   Ao entrar, você cai direto em `/super-admin`.

## O site abriu sem estilos (fundo branco, letras grandes)?

O projeto usa **Tailwind CSS v3** (travado em `3.4.17`) com estes quatro arquivos alinhados na **raiz**:
`package.json`, `tailwind.config.ts`, `postcss.config.mjs` e `src/app/globals.css` (com `@tailwind base/components/utilities`).

Antes de cada build, o script `scripts/verificar-tailwind.mjs` confere esse alinhamento e **interrompe o build**
explicando o problema, em vez de publicar o site sem CSS. As causas mais comuns que ele detecta:

- Tailwind v4 instalado (sobra de `create-next-app`) ou o plugin `@tailwindcss/postcss` no `package.json`.
- `globals.css` ou `postcss.config.mjs` no formato da v4.
- Uma pasta `app/` na raiz do repositório: o Next.js passa a ignorar `src/app`.
- Mais de um arquivo de configuração do PostCSS.

Se atualizar um repositório antigo, apague `package-lock.json`, `node_modules` e qualquer `app/` da raiz,
rode `npm install` e, na Vercel, faça o redeploy **sem o cache de build**.

## Como a segurança funciona

- Cada dono só lê e altera a própria loja (RLS no banco + a loja é descoberta no servidor, nunca vem do navegador).
- O dono não consegue alterar `assinatura_ativa` (permissão por coluna) nem escrever nada com a assinatura inativa.
- Lojas bloqueadas somem da leitura pública e mostram a tela "Cardápio Temporariamente Indisponível".
- `/super-admin` exige o e-mail da variável (confirmado). As Server Actions refazem essa checagem.
- A chave `service_role` só é usada em código de servidor (`import 'server-only'`).
- Novas lojas nascem ativas (período de teste). Para nascerem bloqueadas até você liberar:
  `alter table public.lojas alter column assinatura_ativa set default false;`

## Estrutura

```
src/
  app/            páginas e Server Actions (landing, auth, admin, super-admin, loja/[slug])
  components/     ui, auth, admin, super-admin, cardapio
  lib/            clientes Supabase, máscaras, imagem, WhatsApp, utilitários
  types/          tipos compartilhados
  middleware.ts   protege /admin e /super-admin
scripts/          verificar-tailwind.mjs (roda antes do build)
supabase/         scripts SQL
```

No Next.js 16 o arquivo `middleware.ts` passa a se chamar `proxy.ts` (com a função `proxy`).
