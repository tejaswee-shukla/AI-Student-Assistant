# AI Student Assistant (ASA) - Development Guide

## 📋 Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Installation](#2-installation)
3. [One-Command Setup](#3-one-command-setup)
4. [Environment Variable Configuration](#4-environment-variable-configuration)
5. [Database Setup](#5-database-setup)
6. [Database Migrations](#6-database-migrations)
7. [Database Reset and Refresh](#7-database-reset-and-refresh)
8. [Running API and Web Services](#8-running-api-and-web-services)
9. [Running Tests](#9-running-tests)
10. [Running Lint and Build](#10-running-lint-and-build)
11. [AI Service Mocking](#11-ai-service-mocking)
12. [Troubleshooting](#12-troubleshooting-common-issues)

---

## 1. Prerequisites

### Software Requirements

| Requirement | Version | Installation |
| ----------- | ------- | ------------ |
| **Node.js** | `>= 20` | `nvm use 22` or download from [nodejs.org](https://nodejs.org) |
| **pnpm** | `>= 8` | `npm install -g pnpm` |
| **Docker** | `>= 20.10` | [docker.com](https://www.docker.com/) |
| **Docker Compose** | `>= 2.0` | Included with Docker Desktop |
| **Git** | `>= 2.30` | [git-scm.com](https://git-scm.com/) |
| **VS Code** | `>= 1.80` | [code.visualstudio.com](https://code.visualstudio.com/) |

### Node.js Version

This project uses Node.js **22.15.0**. We recommend using [nvm](https://github.com/nvm-sh/nvm) to manage versions:

```bash
nvm install 22
nvm use 22
```

Verify the version:

```bash
node --version  # should output v22.15.0
pnpm --version  # should output 12.29.0 (or later)
```

### VS Code Extensions

The following extensions are recommended and will be installed automatically (or recommended) via `.vscode/extensions.json`:

| Extension | Identifier | Purpose |
| --------- | ---------- | ------- |
| ESLint | `eslint.eslint` | Linting and auto-fix on save |
| Prettier | `prettier.prettier` | Code formatting on save |
| Prisma | `prisma.prisma` | Database schema visualization and migrations |
| Tailwind CSS | `tailwindcss.tailwindcss` | IntelliSense for Tailwind CSS |
| VS Code Icons | `vscode-icons.vscode-icons` | Beautiful file icons |
| Docker | `ms-azuretools.vscode-docker` | Docker container management |
| Rest Client | `humao.rest-client` | API testing via .http files |
| Persian Support | `christian-dimitriadis.vscode-persian-support` | Localization support |

---

## 2. Installation

### Step 1: Clone the repository

```bash
git clone <repository-url>
cd ai-student-assistant
```

### Step 2: Install dependencies

```bash
pnpm install
```

This will install all dependencies defined in `package.json`, including:
- `prisma` - ORM and client generation
- `esbuild` - Fast bundler for development
- `vitest` - Test runner
- `msw` - API mocking library
- `eslint` & `prettier` - Linting and formatting

### Step 3: Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your local configuration values. See the [Environment Variable Configuration](#4-environment-variable-configuration) section for details.

### Step 4: Verify VS Code settings

The project includes `.vscode/settings.json` with format-on-save and ESLint configuration. Open the project in VS Code and the settings will be applied automatically.

---

## 3. One-Command Setup

The `pnpm setup` command automates the entire development environment setup. It performs the following steps:

```bash
pnpm setup
```

### What `pnpm setup` does:

1. **Checks prerequisites** - Validates Node.js version (>= 20), pnpm, and Docker are installed and running
2. **Validates environment variables** - Ensures `.env` file exists with required variables (`DATABASE_URL`, `GROQ_API_KEY`)
3. **Installs dependencies** - Runs `pnpm install`
4. **Starts PostgreSQL** - Launches PostgreSQL via Docker Compose (`docker-compose up -d`)
5. **Waits for database** - Polls until PostgreSQL reports `ready` status (with timeout)
6. **Generates Prisma client** - Runs `prisma generate`
7. **Runs migrations** - Runs `prisma migrate deploy`
8. **Seeds development data** - Runs `prisma db seed` with sample users, chats, and documents
9. **Starts services** - Launches API server (port 5000) and Web server (port 3000)

### Setup Output

When setup completes successfully, you'll see:

```
=============================================================
🛠️  AI Student Assistant (ASA) - Development Setup
=============================================================

✅ All prerequisites satisfied.

🔐 Validating environment variables.

✅ Environment variables validated.

📦 Installing dependencies.

✅ Dependencies installed successfully.

🐘 Starting PostgreSQL via Docker Compose.

✅ PostgreSQL container started.

⏳ Waiting for PostgreSQL to be healthy...

✅ PostgreSQL is healthy.

⚙️  Generating Prisma client.

✅ Prisma client generated successfully.

🚀 Running database migrations.

✅ Migrations ran successfully.

🌱 Seeding development data.

✅ Database seeded successfully.

🚀 Starting API and Web services.

✅ API and Web services started.

=============================================================
✅ Setup complete! Development environment is ready.
=============================================================

🚀 API Server running at http://localhost:5000
🌐 Web Server running at http://localhost:3000
```

### Handling Setup Failures

If `pnpm setup` fails, the script will:

- Display a meaningful error message indicating what went wrong
- Exit with code `1`
- Leave the environment in a consistent state (partial setup may have occurred, but services should be stoppable)

**Common failure points and fixes:**

| Error | Cause | Fix |
| ----- | ----- | --- |
| `Node.js version too old` | Node < 20 | Run `nvm use 22` |
| `Docker not running` | Docker Desktop stopped | Start Docker Desktop |
| `Docker Compose failed` | Port 5432 in use | Stop other PostgreSQL instances |
| `Missing GROQ_API_KEY` | .env missing key | Add to `.env` or use mock mode |
| `Database not healthy` | PostgreSQL startup delay | Wait a few minutes, check `docker ps` |

---

## 4. Environment Variable Configuration

### Required Environment Variables

Create/editing `.env` file:

| Variable | Description | Example |
| -------- | --------- | ------- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://async_user:async_pass@localhost:5432/asa_db?schema=public` |
| `GROQ_API_KEY` | Groq API key for AI services | `gsk_your_key_here` |

### Optional Environment Variables

| Variable | Default | Description |
| -------- | ------- | --------- |
| `NODE_ENV` | `development` | Environment mode (`development` or `production`) |
| `PORT_API` | `5000` | API server port |
| `PORT_WEB` | `3000` | Web client port |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed CORS origin |

### `.env.local` Management

- `.env` is tracked in git (but should not contain real secrets)
- `.env.local` is **gitignored** (added to `.gitignore`)
- `.env.local` takes precedence over `.env` for local overrides
- Never commit real API keys or credentials

### Example `.env` file

```env
# Database
DATABASE_URL="postgresql://async_user:async_pass@localhost:5432/asa_db?schema=public"

# Groq AI API
GROQ_API_KEY="gsk_example_groq_key_for_development_only"

# Application
NODE_ENV="development"
PORT_API="5000"
PORT_WEB="3000"
CORS_ORIGIN="http://localhost:3000"
```

### Neon (Remote PostgreSQL) Compatibility

If you prefer to use Neon (serverless PostgreSQL) instead of local Docker:

```env
# Neon connection example
DATABASE_URL="postgresql://neondb_owner:pnpxxxxx@ep-name.aws.region.aws.com/asa_db?sslmode=require"

# Keep GROQ_API_KEY as needed
GROQ_API_KEY="gsk_your_key_here"
```

> **Note**: When using Neon, ensure `sslmode=require` is included in the connection string.

---

## 5. Database Setup

### PostgreSQL via Docker Compose

The project uses Docker Compose to run a local PostgreSQL instance. The configuration is in `docker-compose.yml`.

#### Service Details

| Property | Value |
| -------- | ----- |
| **Image** | `postgres:15-alpine` |
| **Container Name** | `asa_postgres` |
| **Database** | `asa_db` |
| **User** | `async_user` |
| **Password** | `async_pass` |
| **Port** | `5432:5432` |
| **Health Check** | `pg_isready -U async_user -d asa_db` |

#### Volumes

- `pg_data` - Persistent volume for PostgreSQL data (survives container restarts)

#### Starting PostgreSQL Manually

```bash
# Start the PostgreSQL container
docker-compose up -d

# Check logs
docker-compose logs postgres

# Verify it's running
docker ps

# Check health
docker exec asa_postgres pg_isready -U async_user -d asa_db
```

#### Stopping PostgreSQL

```bash
docker-compose down
```

### Prisma Schema

The database schema is defined in `prisma/schema.prisma`. It includes the following models:

| Model | Purpose |
| ----- | ----- |
| `User` | Application users with email and profile info |
| `Chat` | Chat conversations between users and AI |
| `Message` | Individual messages within chats |
| `Document` | Uploaded documents associated with chats |
| `DocumentChat` | Many-to-many relationship between users and chats |

> **Important**: Do not modify the Prisma schema unnecessarily. If changes are needed, create a new migration using `pnpm db:migrate`.

### Database Connection Verification

After running `pnpm setup`, verify the database is accessible:

```bash
# Using psql (if installed)
psql "postgresql://async_user:async_pass@localhost:5432/asa_db?schema=public"

# Inside psql
SELECT 1;
-- Should output: 1
```

---

## 6. Database Migrations

### Creating a New Migration

When you modify `prisma/schema.prisma`, create a new migration:

```bash
pnpm prisma migrate dev --name "description_of_change"
```

This will:
1. Generate a migration file in `prisma/migrations/`
2. Apply the migration to the local database
3. Update the Prisma client

### Deploying Migrations to Production

```bash
pnpm prisma migrate deploy
```

### Available Migration Commands

| Command | Description |
| ------- | --------- |
| `pnpm prisma migrate dev --name "init"` | Create and apply migration interactively |
| `pnpm prisma migrate deploy` | Apply all pending migrations |
| `pnpm prisma migrate reset --force` | Reset and replay all migrations (destructive) |
| `pnpm prisma migrate status` | Check migration status |

### Migration Workflow Example

```bash
# 1. Modify prisma/schema.prisma (add a new field)
# 2. Create migration
pnpm prisma migrate dev --name "add_role_to_user"

# 3. Verify migration was created
ls prisma/migrations/

# 4. Apply to production/database
pnpm prisma migrate deploy
```

---

## 7. Database Reset and Refresh

### Reset All Migrations (Destructive)

**Warning**: This deletes all data in the database and replays migrations from scratch.

```bash
pnpm prisma migrate reset --force
```

This will:
1. Drop all tables in the database
2. Replay all migrations from the beginning
3. Regenerate the Prisma client

### Refresh/Seed Development Data

After a reset or fresh setup, seed the database with sample data:

```bash
pnpm prisma db seed
```

### Manual Database Refresh Workflow

```bash
# 1. Reset everything (destructive)
pnpm prisma migrate reset --force

# 2. Re-seed with development data
pnpm prisma db seed

# 3. Or use the one-command setup
pnpm setup
```

---

## 8. Running API and Web Services

### Starting Services Independently

#### API Server (port 5000)

```bash
# From project root
pnpm dev:api
```

The API server will start with the following features:
- REST API at `http://localhost:5000`
- Health check at `GET /health`
- API v1 routes at `GET /api/v1/status`
- User, Chat, Message, and Document routes
- Groq AI mock endpoint at `POST /api/v1/groq/mock`
- Mock mode toggle at `POST /api/v1/groq/toggle-mock`

#### Web Client (port 3000)

```bash
# From project root
pnpm dev:web
```

The Web client will start with:
- Static file serving from `public/` directory
- API proxy to the backend
- Client-side routing support
- Available at `http://localhost:3000`

#### Using the One-Command Setup

The easiest way to start both services is:

```bash
pnpm setup
```

This starts both the API and Web services as part of the full setup process.

### API Endpoints

| Method | Endpoint | Description |
| ------ | -------- | --------- |
| `GET /health` | Health check | Returns service status |
| `GET /api/v1/status` | API status | Returns service version info |
| `GET /api/v1/users` | List users | Get all users |
| `POST /api/v1/users` | Create user | Add a new user |
| `GET /api/v1/chats` | List chats | Get all chats for a user |
| `POST /api/v1/chats` | Create chat | Create a new chat |
| `GET /api/v1/chats/:chatId/messages` | List messages | Get messages in a chat |
| `POST /api/v1/chats/:chatId/messages` | Send message | Add a message to a chat |
| `GET /api/v1/documents` | List documents | Get all documents |
| `POST /api/v1/documents` | Upload document | Upload a new document |
| `POST /api/v1/groq/mock` | Groq mock | Mock AI response (dev only) |
| `POST /api/v1/groq/toggle-mock` | Toggle mock | Enable/disable mock mode |

### Web Endpoints

| Method | Endpoint | Description |
| ------ | -------- | --------- |
| `GET /` | Root | Serves index.html |
| `GET /api/v1/status` | Proxy | Proxies to API server |
| `GET *` | Catch-all | Client-side routing |

---

## 9. Running Tests

### Test Runner

This project uses **Vitest** as the test runner.

```bash
# Run all tests
pnpm test

# Run tests with UI
pnpm test:ui

# Run tests in watch mode
pnpm test -- --watch
```

### Test Configuration

Tests are configured in `vitest.config.js` (create if not exists). The project includes test setup for:

- MSW (Mock Service Worker) for API mocking
- Environment variable validation
- Database connection handling (optional)

### Writing Tests

```bash
# Create a test file
touch packages/api/__tests__/health.test.js

# Example test
import { describe, it, expect } from 'vitest';

describe('API Health', () => {
  it('should return healthy status', async () => {
    const response = await fetch('http://localhost:5000/health');
    const data = await response.json();
    expect(data.status).toBe('ok');
  });
});
```

### MSW Integration

Tests can use MSW to mock Groq API responses:

```javascript
import { setupServer } from 'msw';
import { rest } from 'msw';
import { server } from '../msw/handlers';

beforeAll(() => server.listen());
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

test('Groq API mock response', async () => {
  const response = await fetch('http://localhost:5000/api/v1/groq/mock', {
    method: 'POST',
    body: JSON.stringify({ prompt: 'Hello', model: 'mixtral-8x7b' }),
  });
  const data = await response.json();
  expect(data.success).toBe(true);
});
```

---

## 10. Running Lint and Build

### Lint

```bash
pnpm lint
```

This runs ESLint on the `packages/` directory. Fix any reported errors:

```bash
# Auto-fix fixable issues
pnpm lint --fix
```

### Build

Build both the API and Web services:

```bash
# Build API
pnpm build:api

# Build Web
pnpm build:web

# Build both
pnpm build
```

Build outputs:
- `dist/api/` - Compiled API server
- `dist/web/` - Compiled Web client

### Production Build Workflow

```bash
# 1. Setup the environment
pnpm setup

# 2. Install production dependencies
pnpm install --production

# 3. Build the applications
pnpm build

# 4. Start production services
node dist/api/index.js
node dist/web/index.js
```

---

## 11. AI Service Mocking

### Mock Mode

When `GROQ_API_KEY` is not set or `NODE_ENV=development`, the API operates in **mock mode**. This allows offline development without requiring a real Groq API key.

#### Enabling Mock Mode

Mock mode can be enabled in three ways:

1. **Without GROQ_API_KEY**: If `.env` doesn't contain `GROQ_API_KEY`, the server starts in mock mode automatically
2. **Environment variable**: `MOCK_GROQ=true`
3. **HTTP header**: Send `x-mock-mode: true` with requests

#### Mock Response Structure

When mock mode is enabled, Groq API responses return realistic mock data:

```json
{
  "success": true,
  "response": "Mock AI response using mixtral-8x7b for: \"Does anyone have questions on calculus chapter 4?...\"",
  "model": "mixtral-8x7b",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

#### Mock Error Responses

Realistic error scenarios are also mocked:

```json
{
  "error": {
    "message": "Mock error response",
    "type": "invalid_request_error",
    "param": null,
    "code": "invalid_request_error"
  }
}
```

### MSW Handlers

The project includes **Mock Service Worker (MSW)** handlers for test mocking. Location: `packages/shared/msw/handlers.js`.

#### MSW Setup

```javascript
import { setupServer } from 'msw';
import { server } from './msw/handlers';

beforeAll(() => server.listen());
afterAll(() => server.close());
afterEach(() => server.resetHandlers());
```

#### Available Handlers

| Handler | Method | URL | Description |
| -------- | ------- | ----- | --------- |
| Chat completions | `POST` | `/chat/completions` | Success mock response |
| Chat completions | `POST` | `/chat/completions` | Error mock response |
| Embeddings | `POST` | `/embeddings` | Success mock response |
| Embeddings | `POST` | `/embeddings` | Error mock response |

### Production Behavior

- Mock mode **does not affect production** behavior
- When `NODE_ENV=production` and `GROQ_API_KEY` is set, real Groq API calls are made
- Mock mode can be toggled at runtime via `POST /api/v1/groq/toggle-mock`
- Never require a real Groq API key when mock mode is enabled

---

## 12. Troubleshooting Common Issues

### Setup Failures

| Issue | Cause | Fix |
| ----- | ----- | --- |
| `pnpm setup fails on Docker` | Docker not running | Start Docker Desktop, then retry |
| `Port 5432 already in use` | Another PostgreSQL instance | `lsof -i :5432` and kill the process, or stop other instances |
| `Node version too old` | Node < 20 | `nvm use 22` && `nvm install 22` |
| `Missing GROQ_API_KEY` | .env without key | Add to `.env` or use mock mode (see below) |

### Mock Mode Issues

| Issue | Cause | Fix |
| ----- | ----- | --- |
| `Groq API returns 503` | Mock mode not enabled | Set `x-mock-mode: true` header or `MOCK_GROQ=true` env |
| `Responses are empty` | No mock data configured | Check MSW handlers in `packages/shared/msw/handlers.js` |
| `Tests fail with real API` | MSW not active in tests | Add `setupServer()`/`teardownServer()` to test setup |

### Database Issues

| Issue | Cause | Fix |
| ----- | ----- | --- |
| `Prisma client not found` | Didn't run `pnpm prisma generate` | Run `pnpm prisma generate` |
| `Migration failed` | Schema mismatch | `pnpm prisma migrate reset --force` (destructive) |
| `Connection refused` | PostgreSQL not running | `docker-compose up -d` and wait for health check |

### VS Code Issues

| Issue | Cause | Fix |
| ----- | ----- | --- |
| `ESLint not running on save` | Format-on-save disabled | Check `.vscode/settings.json` |
| `Prettier not formatting` | Prettier not installed | `pnpm install` then restart VS Code |
| `Prisma intellisense not working` | Prisma extension not installed | Add `prisma.prisma` to `.vscode/extensions.json` |

### Docker Issues

| Issue | Cause | Fix |
| ----- | ----- | --- |
| `docker-compose up fails` | Resource limits | Check `docker system df`, free up disk space |
| `Container exits immediately` | PostgreSQL startup error | Check logs: `docker-compose logs postgres` |
| `Volumes not persisting` | Volume permissions | Ensure `pg_data` volume exists: `docker volume ls` |

---

## 🎯 Quick Start Checklist

Before running `pnpm setup`, verify:

- [ ] Node.js v22+ is installed (`node --version`)
- [ ] pnpm is installed (`pnpm --version`)
- [ ] Docker Desktop is running
- [ ] `.env` file exists with `DATABASE_URL` and `GROQ_API_KEY`
- [ ] VS Code is opened with the project folder
- [ ] VS Code extensions are installed (recommended)

After `pnpm setup` completes successfully:

- [ ] PostgreSQL is running (`docker ps`)
- [ ] API server at `http://localhost:5000/health`
- [ ] Web server at `http://localhost:3000`
- [ ] Prisma client generated (`prisma/`)
- [ ] Database seeded with sample data
- [ ] All tests pass (`pnpm test`)
- [ ] Lint passes (`pnpm lint`)
- [ ] Production build works (`pnpm build`)

---

## 📞 Need Help?

- Check the [Troubleshooting](#12-troubleshooting-common-issues) section above
- Run `pnpm setup` with verbose output for more details
- Check Docker logs: `docker-compose logs postgres`
- Verify environment variables: `cat .env`
- Review the [DEVELOPMENT.md] for additional context