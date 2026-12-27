# Chiaro

Quadro de tarefas com FastAPI e React: autenticação, busca, prazos, testes e CI.

## Funcionalidades (v1)

- **Contas e isolamento**: cadastro, login, edição de perfil, senhas com Argon2 e sessão em cookie `HttpOnly`. Todas as consultas filtram pelo dono do recurso (acesso a recurso alheio retorna `404`).
- **Quadro em 3 colunas**: `A FAZER`, `FAZENDO` e `FEITO`, com criação, edição, duplicação, arrastar e soltar (mouse e teclado) e paginação por coluna.
- **Prazos**: data e hora opcionais com destaque automático para tarefas atrasadas.
- **Organização**: busca textual, tags, ordenação e filtros sincronizados na URL.
- **Lixeira**: exclusão reversível (soft delete), desfazer imediato por aviso, restauração e exclusão permanente.
- **Qualidade de uso**: atalhos de teclado (`N` nova tarefa, `/` buscar, `?` ajuda, `Esc` fechar), estados de carregamento e erro e atualização otimista com reversão automática.
- **Observabilidade**: logs estruturados em JSON, propagação de `X-Request-ID` e endpoints `/health` e `/health/ready`.

## Arquitetura

```text
api/
  src/chiaro/
    domain/          entidades, erros e regras de filtro sem framework
    application/     casos de uso (uma ação por classe) e ports segregados
    infrastructure/  SQLAlchemy/PostgreSQL, repositório em memória, Argon2, JWT e logs JSON
    http/            rotas FastAPI, schemas Pydantic e middleware de request ID
  tests/
    unit/            testes de domínio e casos de uso sem banco
    contract/        testes de contrato (Liskov) rodando em memória e no PostgreSQL real
    integration/     testes HTTP ponta a ponta com PostgreSQL real
web/
  src/
    features/auth/   autenticação e perfil
    features/tasks/  quadro, filtros na URL, arrastar e soltar, lixeira e atalhos
    shared/ui/       componentes de interface minimalistas
  e2e/               fluxo ponta a ponta com Playwright
```

## Como rodar

### Com Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

- Web: `http://localhost:5173`
- API: `http://localhost:8000`
- Saúde da API: `http://localhost:8000/health`

### Desenvolvimento local

#### API

```bash
cd api
uv sync --dev
uv run alembic upgrade head
uv run uvicorn chiaro.main:app --reload
```

Verificações e testes da API:

```bash
cd api
uv run ruff check .
uv run ruff format --check .
uv run mypy src tests
uv run pytest -v
```

#### Web

```bash
cd web
npm install
npm run dev
```

Verificações e testes do Web:

```bash
cd web
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```
