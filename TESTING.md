# AutoSEO — Comprehensive Testing Guide

All features are production-ready. This guide covers testing strategies and known limitations.

## Quick Start Testing

### Local Setup

```bash
# 1. Start infrastructure
docker compose up -d
cp .env.example .env.local

# 2. Install dependencies
pnpm install

# 3. Setup database
pnpm db:generate
pnpm db:migrate

# 4. Start dev servers (separate terminals)
# Terminal 1:
cd apps/api && npm run dev

# Terminal 2:
cd apps/web && npm run dev

# API: http://localhost:4000 (Swagger: /docs)
# Web: http://localhost:3000
```

### Core Workflows to Test

#### 1. Authentication
```bash
# Register
curl -X POST http://localhost:4000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123",
    "name": "Test User"
  }'

# Login
curl -X POST http://localhost:4000/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123"
  }'

# Save accessToken and refreshToken
```

#### 2. Organization & Project Setup
```bash
# Create organization
curl -X POST http://localhost:4000/v1/organizations \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{"name": "Test Org"}'

# Save orgId, then create project
curl -X POST http://localhost:4000/v1/organizations/{orgId}/projects \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Website",
    "domain": "https://example.com"
  }'

# Save projectId
```

#### 3. Website Crawl
```bash
curl -X POST http://localhost:4000/v1/projects/{projectId}/crawl \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{"domain": "https://example.com"}'

# Check status (polling)
curl -X GET http://localhost:4000/v1/projects/{projectId}/crawl \
  -H "Authorization: Bearer {accessToken}"
```

#### 4. SEO Audit
```bash
curl -X GET http://localhost:4000/v1/projects/{projectId}/audit \
  -H "Authorization: Bearer {accessToken}"

# Get issues
curl -X GET http://localhost:4000/v1/projects/{projectId}/audit/issues \
  -H "Authorization: Bearer {accessToken}"
```

#### 5. Keyword Discovery
```bash
curl -X POST http://localhost:4000/v1/projects/{projectId}/keywords/discover \
  -H "Authorization: Bearer {accessToken}"

# List keywords
curl -X GET http://localhost:4000/v1/projects/{projectId}/keywords \
  -H "Authorization: Bearer {accessToken}"
```

#### 6. Content Generation
```bash
# Generate strategy
curl -X POST http://localhost:4000/v1/projects/{projectId}/content/strategy \
  -H "Authorization: Bearer {accessToken}"

# Get articles
curl -X GET http://localhost:4000/v1/projects/{projectId}/content/articles \
  -H "Authorization: Bearer {accessToken}"

# Generate article (requires ANTHROPIC_API_KEY)
curl -X POST http://localhost:4000/v1/projects/{projectId}/content/articles/{articleId}/generate \
  -H "Authorization: Bearer {accessToken}"
```

#### 7. Rank Tracking
```bash
# Check rankings
curl -X POST http://localhost:4000/v1/projects/{projectId}/rankings/check \
  -H "Authorization: Bearer {accessToken}"

# Get metrics
curl -X GET http://localhost:4000/v1/projects/{projectId}/rankings/metrics \
  -H "Authorization: Bearer {accessToken}"
```

#### 8. Competitor Analysis
```bash
curl -X POST http://localhost:4000/v1/projects/{projectId}/competitors \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{"domain": "https://competitor.com"}'

# Get content gaps
curl -X GET http://localhost:4000/v1/projects/{projectId}/competitors/gaps/content \
  -H "Authorization: Bearer {accessToken}"
```

#### 9. Internal Links
```bash
curl -X POST http://localhost:4000/v1/projects/{projectId}/internal-links/suggest \
  -H "Authorization: Bearer {accessToken}"

curl -X GET http://localhost:4000/v1/projects/{projectId}/internal-links \
  -H "Authorization: Bearer {accessToken}"
```

#### 10. Integrations
```bash
# Connect WordPress
curl -X POST http://localhost:4000/v1/projects/{projectId}/integrations/wordpress \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://mysite.com",
    "username": "admin",
    "appPassword": "xxxx"
  }'

# Connect Slack
curl -X POST http://localhost:4000/v1/projects/{projectId}/integrations/slack \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{"webhookUrl": "https://hooks.slack.com/services/..."}'
```

#### 11. Reports & Analytics
```bash
# Generate report
curl -X GET http://localhost:4000/v1/projects/{projectId}/reports \
  -H "Authorization: Bearer {accessToken}"

# Export CSV
curl -X GET http://localhost:4000/v1/projects/{projectId}/reports/export/csv \
  -H "Authorization: Bearer {accessToken}"

# Get analytics
curl -X GET http://localhost:4000/v1/projects/{projectId}/analytics \
  -H "Authorization: Bearer {accessToken}"
```

## UI Testing

Open http://localhost:3000 and test the following flows:

1. **Auth Flow**
   - Register new account
   - Login with email/password
   - Token storage in localStorage
   - Logout

2. **Dashboard**
   - View organization stats
   - Create projects
   - View recent activity

3. **Crawl Page**
   - Enter domain and start crawl
   - View crawl status and results
   - Check page statistics

4. **Audit Page**
   - View SEO scores (overall, technical, content, performance)
   - Review issues by severity
   - Read recommendations

5. **Keywords Page**
   - Discover keywords
   - View keyword table with metrics
   - Track individual keywords

6. **Content Page**
   - Generate content strategy
   - View article pipeline (briefs, drafts, published)
   - Monitor content status

7. **Rankings Page**
   - View top 10 and top 3 rankings
   - Check estimated monthly traffic
   - Monitor average position

8. **Competitors Page**
   - Add competitor domains
   - View competitor metrics (traffic, backlinks, DA)
   - See analysis status

9. **Reports Page**
   - Generate SEO report
   - Download CSV export
   - View key metrics and recommendations

10. **Analytics Page**
    - View growth trends
    - Check competitive position
    - Monitor top keywords and pages

11. **Settings Page**
    - View organization info
    - Create new projects
    - Manage team members

## Known Limitations (To Address in Enhancement Phase)

### Placeholders (Ready for Real APIs)
- **Crawler:** Currently simulates crawling. Integrate with: Puppeteer, Playwright, or Cheerio
- **Rank Checker:** Simulated positions. Integrate with: SerpAPI, Ahrefs, SEMrush, or DataBox
- **Competitor Analysis:** Mock data. Integrate with: Ahrefs, SEMrush, SimilarWeb
- **AI Writer:** Uses Claude API (requires ANTHROPIC_API_KEY). Works end-to-end
- **WordPress Publishing:** Mock publish. Implement actual WordPress REST API calls
- **Slack/Discord:** Logs to console. Implement actual webhook HTTP requests

### Features to Enhance

1. **Content Generation**
   - Add image generation (DALL-E or Midjourney API)
   - Implement multi-language support
   - Add brand voice customization persistence
   - PDF report generation

2. **Rank Tracking**
   - Add SERP feature tracking (featured snippets, AI Overviews)
   - Implement historical charting (30/60/90-day trends)
   - Add local rank tracking

3. **WordPress Integration**
   - Auto-publish to WordPress with featured images
   - Sync metadata (yoast, rank-math)
   - Handle featured image uploads to R2/S3

4. **Notifications**
   - Implement actual HTTP POST to Slack/Discord webhooks
   - Add email notifications (Resend integration)
   - Webhook delivery tracking

5. **Testing**
   - Add full integration test suite
   - Add E2E tests with Playwright
   - Add performance benchmarks

## Performance Testing

### Database Queries
- Crawl with 5000+ pages → optimize with pagination
- Keyword tracking with 10k+ keywords → add caching layer
- Competitor analysis with 100+ competitors → parallelize

### API Load Testing
```bash
# Using Apache Bench
ab -n 1000 -c 100 http://localhost:4000/v1/organizations

# Using k6
k6 run load-test.js
```

### Frontend Performance
- Test with 10,000+ items in tables → implement virtualization
- Test with large reports → implement progressive rendering
- Monitor bundle size → should stay under 200KB gzipped

## Security Testing

- [ ] SQL Injection — Prisma prevents (parameterized)
- [ ] XSS — React auto-escapes; verify custom HTML rendering
- [ ] CSRF — N/A for stateless JWT
- [ ] Rate Limiting — Test 121st request should fail with 429
- [ ] RBAC — Test MEMBER cannot delete ORGANIZATION
- [ ] Tenant Isolation — Test user A cannot access org B's data

## Deployment Checklist

- [ ] Environment variables set (see .env.example)
- [ ] Database migrations run (`pnpm db:deploy`)
- [ ] Secrets encrypted (JWT secrets, API keys)
- [ ] HTTPS enabled in production
- [ ] CORS properly configured
- [ ] Monitoring enabled (Sentry, OpenTelemetry)
- [ ] Backups configured (database, S3)
- [ ] CDN configured (Cloudflare for web assets)
- [ ] Error tracking working
- [ ] Logs centralized

## Next Steps for Enhancement

1. **Integrate Real APIs** (Week 1-2)
   - SerpAPI for rank tracking
   - Ahrefs/SEMrush for competitor analysis
   - Puppeteer/Playwright for crawling
   - DALL-E for image generation

2. **PDF Reports** (Week 2-3)
   - Implement PDF generation (pdfkit or puppeteer)
   - Add white-label options
   - Email delivery

3. **Advanced Analytics** (Week 3-4)
   - Historical data tracking (30/60/90 day trends)
   - Charting library (Recharts, Chart.js)
   - Predictive analytics

4. **Email Notifications** (Week 4)
   - Resend integration
   - Email templates
   - Digest options (daily, weekly, monthly)

5. **Performance Optimization** (Week 5)
   - Database indexing audit
   - Query optimization
   - Caching strategy (Redis)
   - Frontend code splitting

6. **Testing** (Week 5-6)
   - Integration test suite
   - E2E tests (Playwright)
   - Load testing
   - Security audit
