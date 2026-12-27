# Menu Burger SaaS

Cardápio digital multi-tenant com pedidos via WhatsApp para hamburguerias.
Next.js 15 (App Router) + Tailwind CSS 3 + Lucide Icons + Supabase (Auth, Postgres, Storage).

## Rotas

| Rota | O que é |
|---|---|
| `/` | Landing page comercial |
| `/cadastro` e `/login` | Cadastro self-service e login do dono da hamburgueria |
| `/admin` | Painel do dono (loja, categorias, produtos, fotos) |
| `/super-admin` | Seu painel: números (total, ativas, bloqueadas), lista de lojas, criar nova loja com o dono e ativar/bloquear assinaturas |
| `/super-admin/lojas/[id]` | Montar o cardápio de qualquer loja: configurações, categorias, produtos e fotos |
| `/loja/[slug]` | Cardápio público (ou tela de "indisponível" se a assinatura estiver inativa) |

## Banco de dados (Supabase)

Os cinco scripts estão em `supabase/` e devem rodar nesta ordem (se ainda não rodou):

1. `schema.sql` cria `lojas`, `categorias`, `produtos`, RLS e o trigger de cadastro
2. `migration_002_assinatura.sql` adiciona `assinatura_ativa` e fecha brechas de segurança
3. `migration_003_storage_e_suspensao.sql` cria o bucket público `produtos` e a função das lojas suspensas
4. `migration_004_grants_tabelas.sql` libera SELECT/INSERT/UPDATE/DELETE para `anon`, `authenticated` e `service_role` (sem ela, tudo falha com "permission denied")
5. `migration_005_cobranca.sql` adiciona as colunas de cobrança em `lojas` e a função `minha_cobranca()`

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
| `ASAAS_WEBHOOK_TOKEN` | Token secreto do webhook de pagamento (veja a seção Cobrança). Sem ele o webhook responde 401 |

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

## Super-admin: criar lojas e montar cardápios

- **Criar nova loja:** informa nome, endereço (slug), WhatsApp, taxa, e-mail e senha inicial do dono. O sistema cria o
  usuário já com e-mail confirmado e a loja dele (sem duplicar com o trigger de cadastro). Se algo falhar, nada fica pela metade.
- **Montar cardápio:** o botão em cada linha abre `/super-admin/lojas/[id]`, com o mesmo visual do painel do dono, mais a
  edição do nome e do endereço da loja. As fotos são enviadas pelo servidor (a pasta do Storage pertence ao dono da loja).
- Todas as ações refazem a checagem de super-admin no servidor e usam a chave `service_role` (`SUPABASE_SERVICE_ROLE_KEY`).
- A lógica de cardápio (validações, fotos) fica em `src/lib/loja-servico.ts`, compartilhada com o painel do dono.

## Cobrança da mensalidade (Asaas)

- **Faixa no `/admin`:** mostra o próximo vencimento. Com 5 dias ou menos para vencer fica âmbar, depois de vencida
  fica vermelha, com o botão "Pagar mensalidade" (abre o `link_pagamento`; se estiver vazio, o WhatsApp do suporte).
- **No super-admin:** a lista mostra o vencimento de cada loja, e a tela da loja edita vencimento, link de pagamento e
  os IDs do Asaas (`cliente_cobranca_id` e `assinatura_externa_id`). O botão "Copiar cobrança para WhatsApp" gera a
  mensagem pronta; o envio é manual. O sistema **não dispara nada pago por WhatsApp**.
- **Webhook:** `POST /api/webhooks/pagamento`. No Asaas, cadastre essa URL com o token igual ao `ASAAS_WEBHOOK_TOKEN` e
  marque os eventos `PAYMENT_RECEIVED`, `PAYMENT_CONFIRMED` e `PAYMENT_OVERDUE`. A loja é localizada pela assinatura ou
  pelo cliente cadastrados na tela da loja.
  - Pagamento confirmado: ativa a loja e define o próximo vencimento como o vencimento da cobrança paga + 1 mês.
    Reenvios do mesmo evento (e o par CONFIRMED + RECEIVED do cartão) não somam meses extras.
  - Atraso: bloqueia só se já passaram 3 dias do vencimento da loja.
- **Atenção:** o Asaas costuma avisar o atraso uma única vez, no dia seguinte ao vencimento. Como a tolerância é de 3
  dias, esse primeiro aviso não bloqueia. Para bloquear automaticamente depois da tolerância seria preciso uma rotina
  diária (cron), que ainda não existe. Enquanto isso, bloqueie pelo `/super-admin`.
- O dono da loja nunca lê nem edita as colunas de cobrança de ninguém: só o `service_role` as altera, e o dono lê só a
  própria cobrança pela função `minha_cobranca()`.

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
