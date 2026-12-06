# Gestão de pessoas · Restaurante Rio Verde (Grupo Decio)

Site de lançamentos de RH, escala, **refeição interna** e **vendas da conveniência**.
Roda fora do Lovable: banco e login no **Supabase**, hospedagem na **Vercel** (os dois têm plano grátis).

## O que mudou em relação ao app do Lovable
- **Refeição interna**: lançamento diário da quantidade por negócio (Posto, Restaurante, Peças e Acessórios,
  Conveniência, Bordados, Montagem, Condomínio, PGE). O valor é quantidade × R$ 16,70 (arquivo `src/lib/rvd-extra.ts`).
  O botão "Relatório em PDF" gera o relatório do mês no modelo do PDF, com a logo (`public/logo-grupo-decio.png`).
- **Conveniência**: lançamento de venda com data, item, quantidade, valor e observação; resumo do mês e itens mais vendidos.
- **Escala e impressão**: mostram só nome e sobrenome. O cadastro de Colaboradores mantém o nome completo.
- **Colaboradores**: nomes completos da planilha "Adequação escalas - UNIFICADO RVD" (arquivo `supabase/seed-dados.sql`).
- Login do Lovable (Google/Lovable) removido: entra com e-mail e senha.

## Publicar (cerca de 30 minutos)

### 1. Banco de dados (Supabase)
1. Crie uma conta grátis em supabase.com e um projeto novo (guarde a senha do banco).
2. Menu **SQL Editor** → **New query**. Cole e execute, nesta ordem, o conteúdo de:
   1. `supabase/migrations/0001_estrutura_base.sql`
   2. `supabase/migrations/0002_refeicoes_conveniencia.sql`
   3. `supabase/seed-dados.sql` (seus 56 colaboradores, a escala de dezembro e os lançamentos atuais)
3. **Project Settings → API**: copie a **Project URL** e a chave **anon/publishable**.
4. **Authentication → Providers**: deixe **Email** ligado e **Confirm email** ligado.

### 2. Código no GitHub
1. Crie uma conta em github.com e um repositório novo (privado).
2. Na página do repositório: **Add file → Upload files** e arraste o conteúdo desta pasta
   (sem `node_modules`). Confirme com **Commit changes**.

### 3. Site (Vercel)
1. Crie conta em vercel.com entrando com o GitHub. **Add New → Project** e escolha o repositório.
2. Em **Environment Variables** adicione (use os valores do passo 1.3):
   - `VITE_SUPABASE_URL` e `SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_PUBLISHABLE_KEY` = chave anon/publishable
3. **Deploy**. Ao terminar, copie o endereço do site.
4. No Supabase: **Authentication → URL Configuration** → coloque o endereço do site em **Site URL**.

### 4. Primeiro acesso
- Abra o site → **Primeiro acesso? Criar cadastro** com `matheus.carvalho@grupodecio.com.br`
  (já está autorizado como gerente), defina a senha e confirme pelo e-mail.
- Para a assistente: em **Acessos da equipe**, cadastre o e-mail dela; ela cria o próprio acesso.

> As senhas do Lovable não podem ser exportadas, por isso o acesso é recriado no passo 4.

## Desenvolvimento
```
cp .env.example .env   # preencha com os dados do Supabase
npm install --legacy-peer-deps
npm run dev
npm test
```
