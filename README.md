# PulseWatch — Dashboard de Monitoramento

![CI](https://github.com/yofaelz/dashboard-de-monitoramento-/actions/workflows/ci.yml/badge.svg)
![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0B5B75)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)

Dashboard para cadastrar serviços, acompanhar verificações de disponibilidade,
consultar latência e visualizar incidentes. A aplicação usa React, Express,
PostgreSQL e Prisma.

## Recursos

- Cadastro, login e sessões protegidas
- Monitoramento periódico de endpoints HTTP/HTTPS públicos
- Status online, offline e aguardando em tempo real
- Métricas de latência, uptime e incidentes ativos
- Atualizações via WebSocket e histórico dos últimos 30 dias
- Temas claro e escuro com interface responsiva
- Alertas por Discord, Slack e e-mail

## Requisitos

- Node.js 22+
- npm 10+
- Docker com Docker Compose (para PostgreSQL ou para iniciar tudo)

## Início rápido com Docker

```bash
cp .env.example .env
docker compose up --build
```

Abra `http://localhost:8080`, crie uma conta e cadastre uma URL pública. O
Compose inicia o PostgreSQL, aplica as migrations, inicia a API e serve o
frontend. Troque os valores de exemplo no `.env` antes de expor a aplicação à
internet.

## Desenvolvimento local

```bash
cp .env.example .env
cp packages/backend/.env.example packages/backend/.env
docker compose up -d database
npm install
npm run prisma:generate
npm run db:migrate:dev
```

Em terminais separados, inicie a API e o frontend:

```bash
npm run dev:backend
npm run dev:frontend
```

O dashboard fica em `http://localhost:5173`; a API, em `http://localhost:3000`.
O frontend encaminha `/api` e `/socket.io` para a API durante o desenvolvimento.
Os testes de integração também precisam do PostgreSQL iniciado e das migrations
aplicadas.

## API

- `GET /api/health` (também disponível em `/health`)
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/services`, `POST /api/services`, `DELETE /api/services/:id`
- `GET /api/metrics?hours=24`, `GET /api/metrics/summary`
- `GET /api/events?limit=20`

As rotas de serviços, métricas e eventos exigem sessão autenticada. O backend
aceita somente URLs HTTP/HTTPS públicas e fixa o endereço DNS validado durante
cada verificação para bloquear acesso a redes privadas e endereços de metadata.

## Alertas

Os alertas são enviados quando um serviço muda para offline e quando recupera.
Configure os canais no ambiente do backend: `DISCORD_WEBHOOK_URL`,
`SLACK_WEBHOOK_URL` e/ou o conjunto `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, `SMTP_FROM` e `ALERT_EMAIL`. As URLs de webhook devem ser
HTTPS e usar os domínios oficiais do Discord ou Slack.

## Scripts

| Comando                     | Descrição                                    |
| --------------------------- | -------------------------------------------- |
| `npm run dev:frontend`      | Inicia o servidor de desenvolvimento do Vite |
| `npm run dev:backend`       | Inicia a API Express e o agendador           |
| `npm run prisma:generate`   | Gera o Prisma Client                         |
| `npm run db:migrate:dev`    | Cria/aplica migrations no desenvolvimento    |
| `npm run db:migrate:deploy` | Aplica migrations pendentes                  |
| `npm test`                  | Executa testes unitários e de integração     |
| `npm run lint`              | Executa ESLint                               |
| `npm run format:check`      | Verifica formatação com Prettier             |
| `npm run build`             | Compila frontend e backend                   |

## Estrutura

```text
packages/
  backend/   API, autenticação, monitoramento, alertas e Prisma
  frontend/  React, Tailwind CSS, Recharts e Socket.IO
.github/workflows/ci.yml
docker-compose.yml
render.yaml
vercel.json
```

## Deploy

- **Docker:** `docker compose up --build`; o frontend é servido pelo Nginx e
  encaminha API e WebSockets para o backend.
- **Vercel:** importe o repositório, use a configuração de `vercel.json` e defina
  `VITE_API_URL` como a URL pública da API com o sufixo `/api`.
- **Render:** use `render.yaml` para criar a API e configure `DATABASE_URL` com
  uma instância PostgreSQL, por exemplo no Neon; configure também `FRONTEND_URL`
  com a origem publicada do frontend.

O deploy público exige contas nos provedores, configuração de domínio e valores
secretos próprios. Não coloque senhas, JWT secrets ou webhooks no repositório.

## Roadmap

- [x] Fase 0 — Estrutura e ferramentas
- [x] Fase 1 — Dashboard responsivo, temas e gráficos
- [x] Fase 2 — API de serviços, métricas e health check
- [x] Fase 3 — PostgreSQL e Prisma
- [x] Fase 4 — Monitoramento periódico de URLs
- [x] Fase 5 — Latência, uptime e incidentes históricos
- [x] Fase 6 — Atualizações em tempo real com Socket.IO
- [x] Fase 7 — Alertas por e-mail, Discord e Slack
- [x] Fase 8 — Cadastro, login, JWT e rotas protegidas
- [x] Fase 9 — Docker Compose
- [x] Fase 10 — CI e configuração de deploy
- [x] Fase 11 — TypeScript, camadas, testes, responsividade e temas
