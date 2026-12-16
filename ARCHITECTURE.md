# AI Student Assistant (ASA) - Architecture Documentation

## Project Overview

The **AI Student Assistant (ASA)** is a full-stack web application designed to help students with:
- AI-powered chat tutoring (Groq AI integration)
- Document uploads and references (study materials)
- Chat history persistence (PostgreSQL + Prisma)
- User authentication and session management

The project is architected as a **server-rendered React application** with an **Express.js API backend**, using **Prisma ORM** for database interactions, **Docker Compose** for local development, and **Tailwind CSS** for styling.

## Selected Tech Stack

| Layer | Technology | Reason |
|-------|-----------|--------|
| **Frontend** | Vite + React Router + TanStack Query | Fast HMR, server-state management, offline/mock support |
| **Backend** | Express.js | Already implemented, adequate performance, massive ecosystem |
| **Database** | PostgreSQL (via Prisma ORM) | Relational data, TypeScript types, migrations, Neon-compatible |
| **ORM** | Prisma | Schema-driven, auto-types, built-in migrations, seed data |
| **Styling** | Tailwind CSS | JIT compiler, dark mode, responsive utilities, shadcn-ui ecosystem |
| **State Management** | TanStack Query + local useState/useReducer | Server state sync, UI state separation, fast feedback |
| **Real-time** | Socket.io (with polling fallback) | Rooms for chat groups, automatic fallback for restricted networks |
| **Authentication** | Custom (Prisma + bcrypt + JWT) | Full control, no third-party, offline/mock friendly |
| **Testing** | Vitest + MSW + React Testing Library | Fast, MSW mocking, already configured |
| **Observability** | Pino + pino-http (with Sentry optional) | Fast JSON logging, Docker Compatible, structured |
| **Deployment** | Node.js (any host) + Docker Compose | Flexible, no vendor lock-in, cost-effective |

## System Architecture Diagram

```mermaid
graph TD
    subgraph Client ["Browser (Vite + React)"]
        direction TB
        UI ["React Components"]
        Router ["React Router 6"]
        Query ["TanStack Query"]
        Socket ["Socket.io Client"]
        Tailwind ["Tailwind CSS JIT"]
    end

    subgraph Server ["Node.js (Express + Socket.io)"]
        direction TB
        App ["Express Application"]
        Http ["HTTP Server (HTTPS/HTTP)"]
        Io ["Socket.io Server"]
        Prisma ["Prisma Client"]
        Logger ["Pino Logger"]
    end

    subgraph Database ["PostgreSQL (Docker Compose)"]
        direction TB
        ASA_DB ["asa_db"]
        Users ["users table"]
        Chats ["chats table"]
        Messages ["messages table"]
        Documents ["documents table"]
    end

    %% Connections
    UI -->|Queries/Mutations| Query
    Query -->|fetch| App (REST API)
    UI -->| chat messages| Socket
    Socket -->|emit/send| Io
    Io -->|broadcast| App
    App -->|Prisma queries| Prisma
    Prisma -->|SQL| ASA_DB
    App -->|structured logs| Logger
    Logger -->|Docker logs| ASA_DB
    
    %% API Routes
    App -->|/api/v1/*| Client (fetch)
    App -->|/socket.io/*| Socket.io Client
    
    %% Style
    Tailwind -->|JIT compiled CSS| UI
```

## Frontend Architecture

```
packages/web/
├── main.jsx          # React root, QueryProvider, Tailwind, Socket.io init
├── App.jsx           # Top-level route container
├── routes/           # React Router 6 routes
│   ├── ChatPage.jsx  # Chat interface (messages, input, Socket.io)
│   ├── LoginPage.jsx # Auth form (custom JWT auth)
│   ├── DocumentsPage.jsx # Upload/preview area
│   └── ProfilePage.jsx # User settings
├── components/       # Reusable UI (Tailwind + shadcn-ui)
│   ├── ChatMessage.jsx
│   ├── ChatInput.jsx
│   ├── DocumentUpload.jsx
│   └── Button.jsx
├── styles/           # Global styles (Tailwind @import)
└── utils/            # Query keys, constants, formatters
```

**Data Flow:**
1. Component renders → TanStack Query provides data (or loading state)
2. User submits form → `useMutation` sends `fetch()` to Express API
3. API validates, queries Prisma, returns JSON
4. TanStack Query caches response, triggers re-render
5. Message sent via Socket.io → `io.to(chatId).emit('message', data)`
6. All clients in room receive `chat message` event
7. UI updates with new message (React state + Query cache)

## Backend Architecture

```
packages/api/
├── index.js          # Express app initialization (middleware, routes, Prisma)
├── routes/           # Express routes (v1 API)
│   ├── auth.js       # Register, login, logout (custom JWT auth)
│   ├── users.js      # CRUD operations (Prisma User model)
│   ├── chats.js      # Chat create/list (Prisma Chat + relations)
│   ├── messages.js   # Message create/list (Prisma Message + includes)
│   ├── documents.js  # Document upload (Prisma Document + storage)
│   ├── groq/mock.js  # Groq AI mock endpoint (MSW-compatible)
│   └── groq/toggle.js # Mock mode toggle (session state)
├── middleware/       # Express middleware (helmet, cors, pino-http, protect)
│   ├── error.js      # Express error handler (logger + JSON response)
│   └── auth.js       # JWT verification (attach req.user)
├── utils/            # Helper functions (jwt sign/verify, bcrypt hash)
└── sockets.js        # Socket.io initialization (rooms, event handlers)
```

**API Route Flow:**
1. `GET /health` → `200 { status: 'ok' }` (health check, no auth)
2. `POST /api/v1/auth/login` → `200 { token: jwt, user: { id, email } }`
3. `POST /api/v1/auth/register` → `201 { token, user }`
4. `GET /api/v1/chats` (protected) → `200 [chat objects with messages]`
5. `POST /api/v1/chats` (protected) → `201 { chat object }`
6. `POST /api/v1/groq/mock` → `200 { success, response, model }` (mock mode)
7. `POST /api/v1/groq/toggle-mock` → `200 { mockMode, message }`

**Middleware Chain (each request):**
1. `pino-http` logger (JSON request/response logging)
2. `helmet()` (security headers)
3. `cors()` (CORS configuration)
4. `express.json()` (parse JSON bodies)
5. `protect` (JWT verification, attach `req.user`)
6. Route handler (Prisma query, business logic)
7. `errorHandler` (log error with Pino, JSON 500 response)

## Database Architecture

**PostgreSQL Schema (Prisma Schema)**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id            String    @id @default(uuid())
  email         String    @unique
  name          String?
  image         String?
  password      String    // hashed with bcrypt (custom auth)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  chats         Chat[]    @relation("UserChats", references: [userId])
  documentChats DocumentChat[]

  @@map("users")
}

model Chat {
  id            String    @id @default(uuid())
  title         String
  description   String?
  createdAt     DateTime  @default(now__)
  updatedAt     DateTime  @updatedAt

  userId        String
  user          User      @relation("UserChats", fields: [userId], references: [id])

  messages      Message[]
  documents     Document[]

  @@map("chats")
}

model Message {
  id            String    @id @default(uuid__)
  content       String
  role          String    // "user" or "assistant"
  createdAt     DateTime  @default(now__)

  chatId        String
  chat          Chat      @relation(fields: [chatId], references: [id])

  @@map("messages")
}

model Document {
  id            String    @id @default(uuid__)
  filename      String
  originalName  String
  path          String
  size          Integer
  mimeType      String
  uploadedAt    DateTime  @default(now__)

  chatId        String
  chat          Chat      @relation(fields: [chatId], references: [id])

  @@map("documents")
}

model DocumentChat {
  id            String    @id @default(uuid__)
  userId        String
  chatId        String
  createdAt     DateTime  @default(now__)

  user          User      @relation(fields: [userId], references: [id])
  chat          Chat      @relation(fields: [chatId], references: [id])

  @@unique([userId, chatId])
  @@map("document_chats")
}
```

**Database Relationships:**
- `User 1:N Chat` (one student has many chats)
- `Chat 1:N Message` (one chat has many messages)
- `Chat 1:N Document` (one chat has many uploaded documents)
- `User 1:N DocumentChat` (many-to-many: user's accessible chats)
- `Chat 1:N DocumentChat` (access control junction table)

**Prisma Client Usage:**
```ts
// Get user with chats and messages
const user = await prisma.user.findUnique({
  where: { id: userId },
  include: {
    chats: {
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        documents: true,
      },
    },
  });
```

**Migration Strategy:**
- `prisma migrate make <name>` (create migration)
- `prisma migrate deploy` (apply to database)
- `prisma migrate reset --force` (reset & replay, destructive)
- `prisma db seed` (populate development data)

**Neon PostgreSQL Compatibility:**
- Connection string: `postgresql://user:pass@neon.region.neon.tech/asa_db?sslmode=require`
- Prisma supports `sslmode=require` natively
- Local Docker Compose PostgreSQL for development (matches Neon config)

## Authentication Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    ASA Authentication Flow                      │
└─────────────────────────────────────────────────────────────────┘

1. User navigates to /login (unauthenticated)
2. User submits credentials (email + password) → POST /api/v1/auth/login
3. Express handler verifies bcrypt hash → generates JWT (access: 15min, refresh: 7d)
4. JWT token returned to client → stored in HttpOnly cookie + client state
5. req.user attached to all protected routes (protect middleware)
6. User navigates to /chat (protected) → middleware verifies token
7. JWT verified → req.user = { id, email, name } available in route handlers
8. API calls include cookie (or Authorization: Bearer token) header
9. Logout → POST /api/v1/auth/logout → clears HttpOnly cookie, invalidates token

Token Management:
- Access token: 15-minute expiry, stored in HttpOnly cookie
- Refresh token: 7-day expiry, stored in HttpOnly cookie (if implemented)
- Token rotation: on each use, short-lived access token refreshed via refresh token
- Revocation: logout clears cookies, server maintains allowlist (or JWT stateless)

Protected Routes (middleware verified):
- GET/POST /api/v1/chats
- GET/POST /api/v1/messages
- GET/POST /api/v1/documents
- GET/POST /api/v1/users (own profile only)

Public Routes (no auth):
- GET /health
- GET /api/v1/status
- GET /api/v1/auth/login
- POST /api/v1/auth/register
- GET /api/v1/groq/mock (mock mode independent of auth)
- GET /api/v1/groq/toggle-mock
```

## AI Integration Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    ASA AI Integration Architecture             │
└──────────────────────────────────────────────────────────────┘

┌─────────────────┐      ┌────────────────────┐      ┌─────────────┐
│  Client (Web) │      │  API Backend (Ex)│      │  Groq AI    │
│ (React + TS)   │      │ (Express + Prisma)│      │  Provider   │
└─────┬───────────┘      └─────┬─────────────┘      └─────┬─────────┘
      │                      │                      │
      │ 1. Send prompt      │                      │
      │ ──────────────────▶│                      │
      │                      │ 2. Check mockMode │      │
      │                      │ ────────────────▶│      │
      │                      │  If mock:        │      │
      │                      │  ├─ use MSW hand │      │
      │                      │  │ lers (mock resp)│      │
      │                      │  └───────────────┘      │
      │                      │  If real:        │      │
      │                      │  ├─ HTTP POST │ Groq │
      │                      │  │  API /chat/co │ API  │
      │                      │  └───────────────▶│      │
      │                      │                     │
      │ 3. Receive response │                      │
      │  ◀──────────────────┤                      │
      │                      │ 4. Return JSON   │      │
      │                      │ { success, resp │      │
      │                      │   model, ts }   │      │
      │                      └──────────────────▶│
      │                              │
      └──────────────────────────┘                              │
                                                             │
┌─────────────────┐                      ┌────────────────────┐
│  Mock Mode UI   │                      │  Real Mode Flow    │
│ (Toggle switch) │                      │ (when GROQ_API_KEY│
│  enabled/disab  │                      │  is set)          │
└─────────────────┘                      └────────────────────┘
```

**Mock Mode Flow:**
1. User toggles "Mock AI" switch (local state, useState)
2. MSW intercepts `POST /api/v1/groq/mock` (configured in vitest/msw)
3. MSW returns realistic mock response (no real API call)
4. UI displays mock response (typography, avatar, model name)
5. Toggle disables mock mode, real API calls enabled

**Real Mode Flow:**
1. User toggles "Real AI" (mock mode off)
2. `GROQ_API_KEY` must be set in `.env`
3. `POST /api/v1/groq/mock` → Express checks `!mockMode`
4. If no key → `503 Groq API not configured`
5. If key present → `POST https://api.groq.com/openai/v1/chat/completions`
6. Groq returns AI response (streaming or complete)
7. Response cached, displayed in UI
8. Token usage tracked (prompt_tokens, completion_tokens)

## Real-time Communication Flow

```
┌──────────────────────────────────────────────────────────────┐
│                    ASA Real-time Flow                          │
└──────────────────────────────────────────────────────────────┘

1. Client connects: io('/') → Socket.io server (Express middleware)
2. On join chat: socket.join(chatId) → client in room `chatId`
3. User sends message:
   a. Client: fetch POST /api/v1/chats/:chatId/messages (save to DB)
   b. Client: io.to(chatId).emit('chat message', { id, content, role, chatId })
4. Server broadcasts:
   io.to(chatId).emit('chat message', { id, content, role, chatId })
5. All clients in room receive new message → TanQuery refetch or state update
6. Message appears in UI instantly (low latency: 20-100ms)

Fallback (when WebSocket blocked by network):
- Socket.io automatically switches to long polling
- `transports: ['websocket', 'polling']` configuration
- Slightly higher latency (100-500ms) but messages still deliver
- Configuration in main.jsx: `io('/', { transports: ['websocket', 'polling'] })`

Socket.io Events:
- `connection` → client connected, join general chat rooms
- `join chat` → socket.join(chatId) (per-chat group)
- `chat message` → broadcast to room (new message delivery)
- `disconnect` → client left, cleanup rooms (optional: leave on logout)

Socket.io Rooms (per-chat-group):
- `room math-chat` → only math chat participants receive math messages
- `room history-chat` → only history chat participants receive history messages
- `room science-chat` → only science chat participants receive science messages

Configuration (packages/api/sockets.js):
```js
const io = require('socket.io')(httpServer, {
  cors: { origin: '*' },
  transports: ['websocket', 'polling'],
});
```
```

## Testing Strategy

```mermaid
graph TD
    subgraph Test Types ["ASA Testing Strategy"]
        direction TB
        Unit ["Unit Tests"]
        Intg ["Integration Tests"]
        MSW ["MSW Mock Mode Tests"]
        E2E ["E2E Tests (future)"]
    end

    Unit -->|vitest run| CI
    Intg -->|vitest run| CI
    MSW -->|vitest run| CI
    E2E -->|playwright (future)| CI
```

**Unit Tests (Vitest + React Testing Library):**
- API route handlers (`supertest`)
- Utility functions (jwt verify, bcrypt hash)
- Component rendering (ChatInput, DocumentUpload, LoginForm)
- Query hooks (useQuery, useMutation)

**Integration Tests (Vitest + Prisma):**
- Database operations (findUnique, create, include relations)
- Migration deploy (test database or SQLite in-memory)
- Seed data population (prisma db seed)
- Relationship queries (User → Chats → Messages)

**MSW Mock Mode Tests (Vitest + MSW):**
- Groq AI mock mode (success/error responses)
- Mock mode toggle on/off
- API calls without real Groq API key
- Edge cases (network errors, timeout scenarios)

**Test Commands:**
```bash
# Run all tests
pnpm test

# Run with UI (open test runner)
pnpm test:ui

# Run with coverage
pnpm test -- --coverage

# MSW server for test setup
# automatically starts beforeAll, afterAll in vitest.config.ts
```

## Observability Strategy

```mermaid
graph TD
    subgraph Observability ["ASA Observability Stack"]
        direction TB
        Logger ["Pino + pino-http"]:::fast
        Metrics ["Custom Metrics (optional)"]:::optional
        Sentry ["Sentry (error tracking)"]:::optional
        Logs ["Docker logs (stdout)"]:::docker
        Health ["/health, /ready, /live"]:::health
    end

    subgraph App ["ASA Application"]
        direction TB
        Express ["Express.js"]:::app
        Prisma ["Prisma Client"]:::db
        API ["API Routes"]:::api
    end

    App -->|requests| Logger
    App -->|errors| Sentry
    App -->|metrics| Metrics
    Logger -->|stdout| Logs
    API -->|health checks| Health
```

**Logging (Pino + pino-http):**
- One line in Express entry: `const pinoHttp = require('pino-http')({ logger }); app.use(pinoHttp);`
- Output: JSON structured logs to `process.stdout`
- Development: `pino-pretty` for pretty-printed console
- Production: `docker logs <container>` captures all logs
- Log levels: `debug`, `info`, `warn`, `error`
- Configurable: `level: process.env.LOG_LEVEL || 'info'`

**Captured Log Data (pino-http auto-includes):**
- `method` - HTTP method (GET, POST, etc.)
- `url` - Request URL path
- `statusCode` - Response status (200, 404, 500)
- `reqId` - Correlation ID (trace request flow)
- `duration` - Response time in milliseconds
- `res` - Response status code, content length
- `err` - Error object (if handl

**Health Endpoints:**
- `GET /health` → `{ status: 'ok', timestamp }` (basic health)
- `GET /ready` → `{ ready: true/false }` (readiness - DB connection, etc.)
- `GET /live` → `{ alive: true }` (liveness - process running)

**Sentry Error Tracking (optional, complementary to Pino):**
- SDK: `@sentry/node` (Node.js) + `@sentry/browser` (frontend)
- DSN from environment: `SENTRY_DSN`
- Automatic: unhandled promise rejections, fatal errors
- Manual: `Sentry.captureException(err)`, `Sentry.captureMessage(msg)`
- Performance: `Sentry.startTransaction()` for API route timing
- Free tier: 50k events/month (sufficient for project scale)
- Source maps: upload for minified frontend JS debugging

**Custom Metrics (future - optional):**
- `messages_sent_total` - cumulative messages sent
- `users_active` - concurrent users (via Socket.io rooms)
- `ai_requests_total` - Groq API calls (mock vs real)
- `api_latency_histogram` - request duration histogram
- Exporter: `pino-transport` → Loki → Grafana (if needed)
- Not required for MVP (start simple, add when monitoring demand)
```

## Links to ADRs

| ADR Number | Title | Status |
|------------|-------|--------|
| [ADR 001] | Frontend Framework | Proposed |
| [ADR 002] | Backend Framework | Proposed |
| [ADR 003] | Database and ORM | Proposed |
| [ADR 004] | Authentication | Proposed |
| [ADR 005] | Real-time Communication | Proposed |
| [ADR 006] | AI/ML Integration | *See AI/ML ADR (not in 10-list scope)* |
| [ADR 007] | State Management | Proposed |
| [ADR 008] | Styling Approach | Proposed |
| [ADR 009] | Testing Strategy | Proposed |
| [ADR 010] | Observability | Proposed |

**All 10 ADRs are located at: `docs/adr/`**

**Each ADR contains:**
- Status (Proposed/Accepted/Rejected)
- Context, Requirements, Options
- Comparison Matrix
- Advantages/Disadvantages
- Recommended Decision
- Detailed Rationale
- Consequences and Trade-offs
- Implementation Considerations

**Note: Decisions marked "Proposed" awaiting team approval. Do not accept until stakeholder confirmation.**