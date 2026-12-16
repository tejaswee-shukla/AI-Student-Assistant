# AI Student Assistant (ASA)

## Project Overview

The AI Student Assistant (ASA) is a full-stack web application helping students with AI-powered chat tutoring, document management, and chat history persistence.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) - System architecture, tech stack, and component diagrams
- [docs/adr/](docs/adr/) - Architecture Decision Records (10 ADRs covering frontend, backend, database, auth, real-time, state management, styling, testing, and observability)
- [DEVELOPMENT.md](DEVELOPMENT.md) - Complete development guide (prerequisites, setup, environment config, database, migrations, testing, troubleshooting)

## Quick Start

```bash
# Install dependencies
pnpm install

# Run full development setup (PostgreSQL, Prisma, migrations, seed, services)
pnpm setup

# Start development servers
pnpm dev:api    # API server at http://localhost:5000
pnpm dev:web    # Web client at http://localhost:3000
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `pnpm setup` | Complete development environment setup |
| `pnpm dev:api` | Start API server |
| `pnpm dev:web` | Start Web client |
| `pnpm build:api` | Build API production assets |
| `pnpm build:web` | Build Web production assets |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run Vitest test suite |
| `pnpm prisma generate` | Generate Prisma client |
| `pnpm prisma migrate deploy` | Run database migrations |
| `pnpm prisma db seed` | Seed development data |

## Architecture Decisions

All architectural decisions are documented in [docs/adr/](docs/adr/):

- [ADR 001] Frontend Framework - Vite + React Router
- [ADR 002] Backend Framework - Express.js
- [ADR 003] Database and ORM - Prisma
- [ADR 004] Authentication - Custom (Prisma + bcrypt + JWT)
- [ADR 005] Real-time Communication - Socket.io
- [ADR 007] State Management - TanStack Query + local state
- [ADR 008] Styling Approach - Tailwind CSS
- [ADR 009] Testing Strategy - Vitest + MSW + Testing Library
- [ADR 010] Observability - Pino + pino-http

## Technology Stack

- **Frontend**: Vite, React 18, React Router 6, TanStack Query, TypeScript, Tailwind CSS
- **Backend**: Express.js, Node.js, Prisma ORM, PostgreSQL
- **Database**: PostgreSQL (Docker Compose local, Neon cloud-compatible)
- **Real-time**: Socket.io (with polling fallback)
- **Authentication**: Custom (Prisma + bcrypt + JWT, HttpOnly cookies)
- **Testing**: Vitest, MSW (Mock Service Worker), React Testing Library
- **Observability**: Pino (JSON logging), pino-http (Express integration), Sentry (optional)
- **Styling**: Tailwind CSS (JIT compiler, shadcn-ui ecosystem)
- **Build**: esbuild (fast bundling for API and Web)
- **Package Manager**: pnpm@12.29.0

## Development

See [DEVELOPMENT.md](DEVELOPMENT.md) for complete development guide including:
- Prerequisites (Node.js v22+, pnpm, Docker)
- One-command setup (`pnpm setup`)
- Environment variable configuration
- Database setup and migrations
- Running API and Web independently
- Running tests and lint
- Production build
- Troubleshooting common issues

## AI Provider Configuration

### Local Development
- Obtain a Groq API key at https://console.groq.com/keys
- The `.env.example` file includes the following AI provider variables:
  - `AI_ENABLED=true` - enables/disables AI functionality
  - `AI_PROVIDER=groq` - selects Groq as the AI provider
  - `GROQ_API_KEY` - your Groq API key
  - `GROQ_MODEL=llama-3.3-70b-versatile` - the Groq model to use
  - `OPENAI_API_KEY` / `OPENAI_MODEL` - legacy OpenAI configuration (backward compatible)
  - `AI_MAX_TOKENS_PER_ORG_PER_DAY=100000` - daily token limit
- To configure Groq as the AI provider:
  1. Copy `.env.example` to `.env`
  2. Set `AI_PROVIDER=groq`
  3. Set `GROQ_API_KEY` with your Groq API key
  4. Set `GROQ_MODEL` with your preferred model (e.g., `llama-3.3-70b-versatile`)
  5. Run `pnpm setup` to restart the API server with the new configuration
- To toggle between Groq and OpenAI legacy mode:
  - Set `AI_PROVIDER=openai` and provide `OPENAI_API_KEY` / `OPENAI_MODEL`
  - The backend automatically falls back to OpenAI configuration when `AI_PROVIDER` is not `groq`

### Production Deployment
- Add the following environment variables through your hosting provider's dashboard:
  - `AI_ENABLED=true`
  - `AI_PROVIDER=groq`
  - `GROQ_API_KEY` - your Groq API key
  - `GROQ_MODEL=llama-3.3-70b-versatile`
  - `AI_MAX_TOKENS_PER_ORG_PER_DAY=100000` (optional)
- **Render.com specific instructions**:
  1. Go to your Render service dashboard
  2. Click on "Environment" tab
  3. Click "Add Environment Variable" for each variable above
  4. Set `AI_PROVIDER=groq` to enable Groq as the AI provider
  5. Deploy the service - Render will automatically redeploy with the new variables
  6. Verify the AI status at the `/health` endpoint

### Verification
- Check the `/health` endpoint confirms AI is enabled and using the correct provider
- Ensure no real API keys are committed to source control
- `.env` and `.env.local` are covered by `.gitignore`