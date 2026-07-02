# AutoSEO — Enterprise AI SEO Automation Platform

A production-ready SaaS platform for intelligent website SEO automation. Rivals and surpasses GetAutoSEO, SurferSEO, and similar platforms.

## Features

### Core Agents

- **Website Crawler** — Crawl entire websites, detect orphans, extract metadata, build site graph
- **SEO Audit** — Analyze titles, meta descriptions, headings, alt tags, structured data, performance
- **Keyword Research** — Discover and cluster keywords by semantic intent and commercial value
- **Content Strategist** — Generate content roadmaps and publishing priorities
- **AI Writer** — Generate EEAT-optimized, SEO-rich content with internal links
- **Internal Linking** — Automatically suggest and implement topical authority links
- **Rank Tracker** — Monitor keyword rankings, SERP features, AI Overviews
- **Competitor Intelligence** — Analyze competitor domains, identify content gaps

### Dashboard

- Real-time KPI cards (pages crawled, issues found, keywords tracked, articles generated)
- Interactive audit results with actionable recommendations
- Content pipeline with publication workflow
- Keyword clustering visualization
- Rank tracking charts
- Responsive design with dark/light mode

## Tech Stack

**Frontend:**
- Next.js 15
- React 19
- TypeScript
- Tailwind CSS v4
- Framer Motion (animations)
- React Query (server state)
- shadcn/ui (components)

**Backend:**
- Node.js
- NestJS
- TypeScript
- PostgreSQL + Prisma ORM
- Redis (queues, caching)
- JWT auth with refresh tokens

**Infrastructure:**
- Docker Compose (local dev)
- MinIO (S3/R2-compatible storage)
- Meilisearch (full-text search)
- Kubernetes-ready Dockerfile (coming)

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker & Docker Compose

### Local Development

1. **Clone and install:**
   ```bash
   cd autoseo
   pnpm install
   ```

2. **Start infrastructure:**
   ```bash
   docker compose up -d
   cp .env.example .env.local
   ```

3. **Setup database:**
   ```bash
   pnpm db:migrate
   pnpm db:generate
   ```

4. **Start dev servers:**
   ```bash
   pnpm dev
   ```

   - API: http://localhost:4000 (Swagger docs at /docs)
   - Web: http://localhost:3000

5. **Create an account and test:**
   - Register at http://localhost:3000/register
   - Create an organization
   - Add your first project (website)
   - Trigger a crawl

## Project Structure

```
autoseo/
├── apps/
│   ├── api/                    # NestJS backend
│   │   └── src/
│   │       ├── auth/           # JWT auth, RBAC
│   │       ├── organizations/  # Multi-tenancy
│   │       ├── projects/       # Website management
│   │       ├── crawler/        # Website crawler agent
│   │       ├── seo-audit/      # SEO analysis
│   │       └── keywords/       # Keyword discovery
│   └── web/                    # Next.js 15 frontend
│       └── app/
│           ├── (auth)/         # Login, register
│           └── (dashboard)/    # Dashboard pages
├── packages/
│   └── database/               # Prisma schema
├── docker-compose.yml          # Local dev infrastructure
└── README.md
```

## API Routes

### Authentication
- `POST /v1/auth/register` — Create account
- `POST /v1/auth/login` — Get token pair
- `POST /v1/auth/refresh` — Rotate refresh token
- `POST /v1/auth/logout` — Revoke refresh token

### Organizations
- `POST /v1/organizations` — Create org
- `GET /v1/organizations` — List user's orgs
- `GET /v1/organizations/:orgId` — Get org details

### Projects
- `POST /v1/organizations/:orgId/projects` — Create project
- `GET /v1/organizations/:orgId/projects` — List projects
- `GET /v1/organizations/:orgId/projects/:projectId/dashboard` — Get KPIs

### Crawler
- `POST /v1/projects/:projectId/crawl` — Start crawl
- `GET /v1/projects/:projectId/crawl/:crawlId` — Get crawl status
- `GET /v1/projects/:projectId/crawl` — List crawls

### SEO Audit
- `GET /v1/projects/:projectId/audit` — Get audit score & recommendations
- `GET /v1/projects/:projectId/audit/issues` — List issues

### Keywords
- `POST /v1/projects/:projectId/keywords/discover` — Discover keywords
- `GET /v1/projects/:projectId/keywords` — List keywords
- `POST /v1/projects/:projectId/keywords/:keywordId/track` — Track keyword

## Authentication

All protected routes require:
```
Authorization: Bearer <accessToken>
```

Tokens are short-lived (15 min). Use `refreshToken` to get a new pair:
```bash
curl -X POST http://localhost:4000/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"..."}'
```

## Multi-Tenancy

- **Organization**: Top-level billing entity
- **Project**: One website per project
- **User roles**: OWNER, ADMIN, MEMBER, VIEWER
- **Hard tenant isolation**: Every query filtered by `organizationId` / `projectId`

## Environment Variables

See `.env.example`. Key ones:

```
DATABASE_URL=postgresql://user:pass@localhost:5432/autoseo
JWT_ACCESS_SECRET=<random_string_48_chars>
STRIPE_SECRET_KEY=<stripe_key>  # Optional in dev
```

## Deployment

### Docker Build

```bash
docker build -f Dockerfile.api -t autoseo-api:latest .
docker build -f Dockerfile.web -t autoseo-web:latest .
```

### Kubernetes (Production)

Helmchart incoming. For now, standard K8s manifests:
- Postgres StatefulSet
- Redis Pod
- API Deployment (3 replicas)
- Web Deployment (3 replicas)
- Ingress controller (nginx)

### Environment (Production)

- Auth0 / Auth.js + email verification
- S3-compatible storage → Cloudflare R2
- PostgreSQL managed database
- Stripe webhooks for billing
- Sentry for error tracking
- OpenTelemetry for APM

## Testing

```bash
pnpm test           # Run all tests
pnpm test --watch   # Watch mode
pnpm test --coverage
```

## Roadmap (Phases 3–5)

**Phase 3:** Content generation, internal linking agent  
**Phase 4:** Rank tracking UI, competitor analysis dashboard  
**Phase 5:** WordPress/Webflow integrations, email notifications, white-label reports

## Contributing

- Feature branches off `develop`
- Pull requests require passing CI
- Follow the SOLID principles and Clean Architecture

## License

Proprietary — Inka-Tech Solutions
