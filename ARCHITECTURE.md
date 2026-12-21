# Graffiti Architecture

This document provides a high-level overview of the Graffiti codebase to help humans and agents understand how the application is structured.

## Overview

Graffiti is an open-source document signing platform built as a **monorepo** using pnpm workspaces and Vite+. The application enables users to create, send, and sign documents electronically.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Remix App (Hono Server)                        │
│                                 apps/graffiti                                  │
├───────────────────┬───────────────────┬───────────────────┬─────────────────┤
│    /api/trpc/*    │    /api/files/*   │    /api/jobs/*    │ React Router UI │
│      (tRPC)       │     (Files)       │    (Jobs API)     │                 │
├───────────────────┴───────────────────┴───────────────────┴─────────────────┤
│                                                                             │
│               ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────────────┐    │
│               │  @trpc  │  │  @lib   │  │  @email │  │    @signing     │    │
│               │  (RPC)  │  │  (CORE) │  │         │  │                 │    │
│               └─────────┘  └────┬────┘  └─────────┘  └─────────────────┘    │
│                                 │                                           │
│              ┌──────────────────┼──────────────────┐                        │
│              │                  │                  │                        │
│         ┌────▼────┐       ┌─────▼─────┐      ┌─────▼─────┐                  │
│         │ Storage │       │   Jobs    │      │    PDF    │                  │
│         │Provider │       │  Provider │      │  Signing  │                  │
│         └────┬────┘       └─────┬─────┘      └─────┬─────┘                  │
│              │                  │                  │                        │
└──────────────┼──────────────────┼──────────────────┼────────────────────────┘
               │                  │                  │
        ┌──────┴──────┐    ┌──────┴──────┐    ┌──────┴──────┐
        │  Database   │    │             │    │ Google KMS/ │
        │     S3      │    │    Local    │    │    Local    │
        └─────────────┘    └─────────────┘    └─────────────┘
```

## Monorepo Structure

### Applications (`apps/`)

| Package                    | Description                                              | Port |
| -------------------------- | -------------------------------------------------------- | ---- |
| `graffiti`         | Main application - React Router (Remix) with Hono server | 3000 |
| `@documenso/docs`          | Documentation site                                       | 3004 |

### Core Packages (`packages/`)

| Package              | Description                                               |
| -------------------- | --------------------------------------------------------- |
| `@graffiti/lib`     | Core business logic (server-only, client-only, universal) |
| `@graffiti/trpc`    | tRPC API layer                                            |
| `@graffiti/db`      | Database layer (Drizzle ORM schema, client, seeds)        |
| `@graffiti/ui`      | UI component library (Shadcn + Radix + Tailwind)          |
| `@graffiti/email`   | Email templates and mailer (React Email)                  |
| `@graffiti/auth`    | Authentication (OAuth via Arctic, WebAuthn/Passkeys)      |
| `@graffiti/signing` | PDF signing (Local P12, CSC)                 |
| `@graffiti/ee`      | Enterprise Edition features                               |
| `@graffiti/assets`  | Static assets                                             |

### Supporting Packages

| Package                      | Description               |
| ---------------------------- | ------------------------- |
| `@graffiti/app-tests`       | E2E tests (Playwright)    |
| `@graffiti/tailwind-config` | Shared Tailwind config    |
| `@graffiti/tsconfig`        | Shared TypeScript configs |

## Tech Stack

| Category | Technology                        |
| -------- | --------------------------------- |
| Frontend | React 18, React Router v7 (Remix) |
| Server   | Hono                              |
| Database | PostgreSQL 15, Drizzle           |
| API      | tRPC                              |
| Styling  | Tailwind CSS, Radix UI, Shadcn UI |
| Auth     | Arctic (OAuth), WebAuthn/Passkeys |
| Email    | React Email, void/email           |
| Jobs     | Local                             |
| Storage  | S3-compatible / Database          |
| PDF      | @libpdf/core, pdfjs-dist          |
| Build    | Vite+ (Vite, vp run)              |
| Testing  | Playwright                        |

## API Architecture

### tRPC API

- **Location**: `packages/trpc/server/`
- **Mount**: `/api/trpc/*`
- **Usage**: Frontend-to-backend communication
- **Auth**: Session-based

## Background Jobs

Jobs handle async operations like email sending, document sealing, and webhooks.

### Architecture

```
┌─────────────────┐     ┌───────────────────────────────────────┐
│ triggerJob()    │────▶│         Job Provider                  │
│                 │     │  ┌─────────────┬─────────────────┐    │
│ - name          │     │  │            Local            │    │
│ - payload       │     │  │         (Database)          │    │
└─────────────────┘     │  └─────────────┴─────────────────┘    │
                        │                │                      │
                        │                ▼                      │
                        │    ┌─────────────────────┐            │
                        │    │  Job Handler        │            │
                        │    │  (async processing) │            │
                        │    └─────────────────────┘            │
                        └───────────────────────────────────────┘
```

### Location

- `packages/lib/jobs/client/` - Provider implementations
- `packages/lib/jobs/definitions/` - Job definitions

### Job Types

**Email Jobs**:

- `send.signing.requested.email` - Signing invitation
- `send-confirmation-email` - Email verification
- `send-recipient-signed-email` - Notify on signature
- `send-rejection-emails` - Rejection notifications
- `send-document-cancelled-emails` - Cancellation notices

**Internal Jobs**:

- `internal.seal-document` - Finalize signed documents
- `internal.bulk-send-template` - Bulk document sending
- `internal.execute-webhook` - External webhook calls

## Swappable Providers

The codebase uses a **strategy pattern** with `ts-pattern` for provider selection via environment variables.

### Storage Provider

Files live in Cloudflare R2. `packages/lib/universal/upload/providers` defines the `StorageProvider` type; the app registers the R2 implementation (`apps/graffiti/src/server/r2-storage-provider.ts`) from `middleware/02.storage.ts`, so packages never import `void/storage`. `DocumentData.data` holds an object key. Downloads go through `/api/files/[token]`, whose short-lived token is bound to one key.

**Location**: `packages/lib/universal/upload/`

### PDF Signing Provider

Cryptographically signs PDF documents.

| Provider         | Description          | Env Value    |
| ---------------- | -------------------- | ------------ |
| Local            | P12 certificate file | `local`      |

**Config**: `SIGNING_TRANSPORT`

**Location**: `packages/signing/`

### Email Provider

Sends transactional emails.

| Provider     | Description                                         |
| ------------ | --------------------------------------------------- |
| `void/email` | Void's email binding, with a local inbox in `vp dev` |

**Config**: none; the sender is the project's address on its registered domain

**Location**: `packages/email/mailer.ts`

### Background Jobs Provider

Processes async jobs.

| Provider | Description           | Env Value         |
| -------- | --------------------- | ----------------- |
| Local    | Database-backed queue | `local` (default) |

**Location**: `packages/lib/jobs/client/`

## Request Flow

### Web Application Request

```
Browser
   │
   ▼
Hono Server (apps/graffiti/server/)
   │
   ├──▶ /api/trpc/* ──▶ tRPC handlers (packages/trpc/)
   │
   ├──▶ /api/jobs/* ──▶ Job handlers (packages/lib/jobs/)
   │
   └──▶ /* ──▶ React Router (apps/graffiti/app/routes/)
                    │
                    ▼
              React Components (packages/ui/)
```

### Document Signing Flow

```
1. Upload Document ──▶ Storage Provider (DB/S3)
                                  │
2. Add Recipients ────────────────┤
                                  │
3. Add Fields ────────────────────┤
                                  │
4. Send Document ─────────────────┤
       │                          │
       ▼                          │
   Email Job ──▶ Email Provider   |
       │                          |
5. Recipient Signs ───────────────┤
       │                          │
       ▼                          │
   seal-document Job              │
       │                          │
       ▼                          │
   Signing Provider ◀─────────────┘
       │
       ▼
   Signed PDF ──▶ Storage Provider
```

## Key Directories

```
documenso/
├── apps/
│   └── remix/
│       ├── app/
│       │   └── routes/           # React Router routes
│       │       ├── _authenticated+/  # Protected routes
│       │       ├── _unauthenticated+/  # Public routes
│       │       └── _recipient+/  # Signing routes
│       └── server/
│           ├── router.ts         # Hono route mounting
│           └── main.js           # Entry point
├── packages/
│   ├── trpc/server/              # tRPC API
│   ├── lib/
│   │   ├── server-only/          # Server business logic
│   │   ├── client-only/          # Client utilities
│   │   ├── universal/            # Shared code
│   │   └── jobs/                 # Background jobs
│   ├── db/                       # Database schema & client
│   ├── signing/                  # PDF signing
│   ├── email/                    # Email templates
│   └── ui/                       # Component library
└── docker/                       # Docker configs
```

## Development

```bash
# Full setup (install, docker, push schema, seed, dev)
pnpm run d

# Start development server
pnpm run dev

# Database GUI
pnpm run db:studio

# Type checking (faster than build)
pnpm exec tsrs --noEmit

# E2E tests
pnpm run test:e2e
```

### Docker Services (Development)

| Service         | Port       |
| --------------- | ---------- |
| PostgreSQL      | 54320      |

## Environment Variables Summary

| Variable                         | Purpose          | Options                                           |
| -------------------------------- | ---------------- | ------------------------------------------------- |
| `SIGNING_TRANSPORT` | Signing provider | `local`, `csc`                                    |

See `.env.example` for the complete list of configuration options.
