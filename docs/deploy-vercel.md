# Publicar na Vercel

Site e API ficam no mesmo projeto e endereço: o site em `/` e a API em `/api`.

## 1. Criar o banco (Neon)

1. Crie uma conta em <https://neon.com> e um projeto.
2. Abra o **SQL Editor**, cole o conteúdo de [`db/neon.sql`](../db/neon.sql), troque a senha e execute.
3. Em **Connect**, copie a string de conexão. Ela usa o usuário dono do banco.

## 2. Criar as tabelas

1. No GitHub: **Settings → Secrets and variables → Actions → New repository secret**.
2. Nome `MIGRATION_DATABASE_URL`, valor: a string copiada (usuário dono).
3. Em **Actions → Migrar banco de produção → Run workflow**.

## 3. Criar o projeto na Vercel

1. **Add New → Project** e importe este repositório.
2. Deixe **Root Directory** na raiz. O `vercel.json` define os serviços.
3. Em **Environment Variables** (ambiente Production):

| Nome | Valor |
| --- | --- |
| `DATABASE_URL` | a string do Neon, trocando usuário e senha pelos de `chiaro_app` |
| `JWT_SECRET` | valor aleatório com 32+ caracteres (um gerador de senhas serve) |

Não coloque na Vercel a string do usuário dono.

4. **Deploy**.

## 4. Conferir

- `https://SEU-PROJETO.vercel.app/api/health/ready` responde `{"status":"ready"}`.
- Crie uma conta, saia e entre de novo.
- Erre a senha 6 vezes: a 6ª é bloqueada.

## Depois

Quando uma atualização trouxer migração nova, rode o workflow do passo 2 outra vez.
