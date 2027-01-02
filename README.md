# Chiaro

Quadro de tarefas com FastAPI e React: autenticação, busca, prazos, internacionalização (`pt-BR`/`en-US`/`it-IT`), testes e CI.

## Demonstração

![Entrando, criando e arrastando tarefas, buscando, usando o pomodoro, vendo o desempenho e trocando o fundo e o idioma](docs/media/demo.gif)

[Ver em vídeo (MP4)](docs/media/demo.mp4)

| Quadro | Login |
| --- | --- |
| ![Quadro com três colunas](docs/media/board.png) | ![Tela de login](docs/media/login.png) |

### Prazo e Google Agenda

Com título e data preenchidos, um link abre o Google Agenda com o evento pronto, sem login no Google pelo Chiaro.

![Janela de nova tarefa com prazo e o link Adicionar ao Google Agenda](docs/media/new-task.png)

### Detalhes em Markdown

![Detalhes de uma tarefa com título, checklist e tabela](docs/media/details.png)

### Projetos e cores

Clique na bolinha ao lado do nome da coluna para trocar a cor.

![Paleta de cores aberta na bolinha da coluna A fazer](docs/media/project.png)

### Idioma e tons de fundo

Em Configurações: três idiomas e três tons para o tema escuro e para o claro.

![Configurações com os idiomas e os tons de fundo](docs/media/settings.png)

### Tema claro

![Quadro no tema claro](docs/media/board-light.png)

### Pomodoro

![Painel do pomodoro aberto no canto inferior direito](docs/media/pomodoro.png)

### Desempenho

![Horas de foco e tarefas concluídas por dia](docs/media/stats.png)

### No celular

<p>
  <img src="docs/media/mobile-board.png" width="250" alt="Quadro no celular, em abas">
  <img src="docs/media/mobile-menu.png" width="250" alt="Menu lateral no celular">
  <img src="docs/media/mobile-profile.png" width="250" alt="Perfil com opções de baixar dados e excluir conta">
</p>

## Funcionalidades

- **Contas e isolamento**: cadastro com confirmação por e-mail (o nome e a senha só são escolhidos no link, e a resposta é a mesma para quem já tem conta), login, edição de perfil, senhas com Argon2 e sessão em cookie `HttpOnly`. Todas as consultas filtram pelo dono do recurso (acesso a recurso alheio retorna `404`).
- **Verificação em duas etapas**: opcional, com qualquer app autenticador (TOTP), 10 códigos de recuperação e navegador de confiança por 30 dias. A chave de cada conta fica criptografada no banco.
- **Recuperar senha**: link por e-mail (Brevo), válido por 30 minutos e uma vez só; trocar a senha encerra as sessões abertas.
- **Projetos**: um quadro por projeto, cada um com suas próprias cores de coluna.
- **Detalhes em Markdown** em cada tarefa, com visualização formatada, botões para formatar sem conhecer Markdown e Raw/Preview enquanto você escreve.
- **Tema claro e escuro**, com três tons de fundo em cada um, e colunas com cores próprias: roxo (a fazer), azul (fazendo) e verde (feito).
- **Pomodoro**: botão de tomate flutuante com foco de 25 min e pausas de 5 e 15 (os minutos de cada etapa podem ser trocados e ficam salvos no aparelho), e contagem que continua com o painel fechado.
- **Desempenho**: horas de pomodoro e tarefas concluídas em 7 dias, 30 dias ou 12 semanas, por projeto, comparadas com o período anterior. O histórico começa na migração `0005`.
- **Privacidade (LGPD)**: aviso de privacidade, download dos próprios dados, exclusão da conta, limite de tentativas de login e de uso, e remoção de contas inativas.
- **Layout responsivo com menu lateral retrátil**: cabeçalho fixo, menu lateral em sanfona (`236px` expandido ↔ `64px` recolhido no desktop; drawer deslizante no mobile/tablet), seção de tags recolhível e rodapé com resumo do quadro.
- **Quadro em 3 colunas**: `A FAZER`, `FAZENDO` e `FEITO` (`TO DO`, `IN PROGRESS`, `DONE`), com criação, edição, duplicação (`(2)`), arrastar e soltar (mouse, toque e teclado; no celular, parar o card no lado da tela abre a coluna vizinha) e paginação por coluna.
- **Calendário e Hoje**: os prazos de todos os projetos por mês, com arrastar para mudar o dia sem perder a hora, e uma lista do que está atrasado e do que é para hoje.
- **Prazo no título**: "Pagar luz sexta 10h" vira a tarefa "Pagar luz" com o prazo preenchido, nos três idiomas.
- **Modelos de projeto**: viagem, estudos, trabalho e casa já começam com tarefas prontas.
- **Prazos e organização**: data e hora opcionais com destaque de atrasadas, link para adicionar ao Google Agenda, busca textual, tags, ordenação e filtros sincronizados na URL.
- **Lixeira**: exclusão reversível (soft delete), desfazer imediato por aviso, restauração e exclusão permanente.
- **Internacionalização (`pt-BR`, `en-US` e `it-IT`)**: português por padrão, seletor de idioma em Menu → Configurações e no ícone de configurações da tela de entrada, com bandeiras SVG, troca sem recarregar a página, persistência em `localStorage`, sincronização de `<html lang>`, plurais nativos e formatação com `Intl`.
- **Qualidade de uso**: atalhos de teclado (`N` nova tarefa, `/` buscar, `[` recolher/expandir menu lateral, `?` ajuda, `Esc` fechar), estados de carregamento e erro e atualização otimista com reversão automática.
- **Observabilidade**: logs estruturados em JSON, propagação de `X-Request-ID`, códigos de erro estáveis na API e endpoints `/health` e `/health/ready`.

## Arquitetura

```text
api/
  src/chiaro/
    domain/          entidades, erros com códigos estáveis e regras de filtro sem framework
    application/     casos de uso (uma ação por classe) e ports segregados
    infrastructure/  SQLAlchemy/PostgreSQL, Argon2, JWT e logs JSON
    http/            rotas FastAPI, schemas Pydantic e middleware de request ID
  tests/
    fakes.py         repositórios em memória usados pelos testes
    unit/            testes de domínio e casos de uso sem banco
    contract/        testes de contrato (Liskov) rodando em memória e no PostgreSQL real
    integration/     testes HTTP ponta a ponta com PostgreSQL real
web/
  src/
    features/auth/   autenticação e perfil
    features/calendar/ calendário do mês e tela Hoje
    features/stats/  tela de desempenho e gráficos
    features/tasks/  quadro, filtros na URL, arrastar e soltar, lixeira e atalhos
    shared/i18n/     configuração i18next tipada, locales pt-BR/en-US/it-IT, Intl e LanguageToggle
    shared/layout/   Header, Sidebar sanfona e Footer responsivos
    shared/ui/       componentes de interface minimalistas
  e2e/               fluxos ponta a ponta e responsividade com Playwright
```

## Como adicionar um novo idioma

Para incluir um novo idioma (por exemplo, `es-ES`), crie o arquivo `web/src/shared/i18n/locales/es-ES.ts` exportando o dicionário com `as const satisfies TranslationResources` (o TypeScript falhará no `typecheck` se qualquer chave presente em `pt-BR.ts` estiver faltando). Em seguida, registre o novo código em `SUPPORTED_LANGUAGES`, `resources` e nas regras de detecção em `web/src/shared/i18n/index.ts`, adicione a opção com sua bandeira SVG em `web/src/shared/i18n/LanguageToggle.tsx` e execute `npm run typecheck && npm run test` dentro de `web/` para validar a paridade das chaves e a formatação `Intl`.

## Como rodar

### Com Docker Compose

Nenhuma senha vem pronta: copie o arquivo de exemplo e preencha os valores vazios (`openssl rand -hex 32` gera cada um).

```bash
cp .env.example .env
docker compose up --build
```

O banco tem três usuários: `chiaro_admin` (administração), `chiaro_owner` (migrações) e `chiaro_app` (API, só lê e grava dados). Se você já tinha um volume de uma versão anterior, apague-o com `docker compose down -v` (**isso apaga os dados**).

Criar conta e recuperar a senha pedem um link por e-mail. Para enviá-lo, preencha `BREVO_KEY` no `.env` (chave da API do Brevo). Sem ela, e fora da Vercel, a API escreve o e-mail no próprio log, com o link: veja com `docker compose logs api` e abra o link no navegador. Na Vercel, sem a chave, nenhum e-mail sai, e ninguém consegue criar conta.

Os limites de tentativas de login e cadastro são guardados no banco. Para publicar na internet, veja [docs/deploy-vercel.md](docs/deploy-vercel.md).

O Compose é só para uso local, não para produção: o site roda no servidor de desenvolvimento do Vite, o site e a API rodam como root e as portas `5173` e `8000` ficam abertas na rede local (a da API é a que o app Android usa). O banco só aceita conexões desta máquina.

- Web: `http://localhost:5173`
- API: `http://localhost:8000`
- Saúde da API: `http://localhost:8000/health`

### Desenvolvimento local

#### API

Suba o banco com o Docker Compose e defina as variáveis (senhas iguais às do banco):

```bash
export DATABASE_URL=postgresql+psycopg://chiaro_app:SENHA@localhost:5432/chiaro
export JWT_SECRET="$(openssl rand -hex 32)"
export COOKIE_SECURE=false
```

```bash
cd api
uv sync --dev
DATABASE_URL=postgresql+psycopg://chiaro_owner:SENHA@localhost:5432/chiaro uv run alembic upgrade head
uv run uvicorn chiaro.main:app --reload
```

Verificações e testes da API. Os testes apagam os dados do banco de `DATABASE_URL` e recusam qualquer banco cujo nome não termine em `_test`. Crie um só para eles, uma vez:

```bash
docker compose exec db psql -U chiaro_admin -d chiaro -c "CREATE DATABASE chiaro_test OWNER chiaro_owner"
```

```bash
cd api
uv run ruff check .
uv run ruff format --check .
uv run mypy src tests
DATABASE_URL=postgresql+psycopg://chiaro_owner:SENHA@localhost:5432/chiaro_test uv run pytest -v
```

#### Web

```bash
cd web
npm ci
npm run dev
```

Verificações e testes do Web:

```bash
cd web
npm run lint
npm run typecheck
npm run test
npm run build
```

O E2E (Playwright) cria contas pela tela e lê o link de cadastro no log da API. Rode a API sem `BREVO_KEY`, com a saída num arquivo, e informe esse arquivo:

```bash
(cd api && uv run uvicorn chiaro.main:app --port 8000) > /tmp/chiaro-api.log 2>&1 &
cd web
E2E_API_LOG=/tmp/chiaro-api.log npm run test:e2e
```

#### App Android

O app em React Native fica em `mobile/`. Veja [mobile/README.md](mobile/README.md).
