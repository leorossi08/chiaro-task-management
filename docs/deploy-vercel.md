# Publicar na Vercel

Site e API ficam no mesmo projeto e endereço: o site em `/` e a API em `/api`.

## 1. Criar o banco (Neon)

1. Crie uma conta em <https://neon.com> e um projeto, na região **São Paulo** (o `vercel.json` roda a API lá).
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
| `CRON_SECRET` | outro valor aleatório; protege a limpeza diária |
| `MFA_ENCRYPTION_KEY` | resultado de `openssl rand -hex 32` (64 letras e números); sem ela, ninguém ativa a verificação em duas etapas |

Marque a `MFA_ENCRYPTION_KEY` como **Sensitive** e guarde uma cópia em um gerenciador de senhas. Se ela for perdida ou trocada, quem já ativou a verificação só entra com código de recuperação.

Não coloque na Vercel a string do usuário dono.

4. **Deploy**.

## 4. Conferir

- `https://SEU-PROJETO.vercel.app/api/health/ready` responde `{"status":"ready"}`.
- Crie uma conta, saia e entre de novo.
- Erre a senha 6 vezes: a 6ª é bloqueada.

## Depois

Quando uma atualização trouxer migração nova, rode o workflow do passo 2 outra vez.

## Alguém perdeu o celular e os códigos de recuperação

1. Confirme quem é a pessoa por um meio que não seja só o e-mail da conta. Quem controla o e-mail já consegue trocar a senha, e a verificação em duas etapas existe para barrar esse caso.
2. No **SQL Editor** do Neon, troque o e-mail e rode:

```sql
DELETE FROM two_factor
WHERE user_id = (SELECT id FROM users WHERE email = 'pessoa@exemplo.com');
```

A conta volta a pedir só a senha, e a pessoa pode ativar a verificação de novo.

## Custo zero

Use os planos gratuitos (Vercel Hobby, para uso pessoal, e Neon Free), sem cadastrar cartão. Confira as cotas atuais de cada um.

Limites da demonstração, ajustáveis por variável de ambiente:

| Variável | Padrão |
| --- | --- |
| `MAX_USERS` | 50 contas |
| `MAX_TASKS_PER_USER` | 100 tarefas, contando a lixeira |
| `MAX_NOTES_PER_USER` | 50 notas escritas à mão |
| `INACTIVE_ACCOUNT_DAYS` | 90 dias sem uso apagam a conta |

Se mudar um limite, ajuste também o texto do aviso de privacidade e das mensagens em `web/src/shared/i18n/locales/`.
