# SpiderNet

An experimental search engine for publicly accessible web pages using Cloudflare Workers, D1 (SQLite + FTS5), Static Assets and a Cron Trigger.

## Features
- Starts with public seed URLs and discovers links from crawled HTML.
- Reads and caches each origin's robots.txt before crawling.
- Stores page titles, descriptions, language, text, domain and crawl timestamps.
- Provides full-text search, index statistics and health endpoints.
- Runs a bounded crawl batch every 5 minutes.

## Scope and responsible crawling
No crawler can guarantee indexing every URL on the internet. Private, paywalled, blocked, dynamic, unlinked and frequently changing pages may not be discoverable. SpiderNet does not bypass logins, CAPTCHAs, paywalls, rate limits or access controls. It honors robots.txt and limits page size and links per page. This is an initial prototype, not a production-scale global index. Before scaling, add robust robots parsing, strict per-host delays, DNS/IP egress protection, sitemap ingestion, canonical URL deduplication, retries with backoff, monitoring and abuse handling.

## Deploy
Requires Cloudflare Workers and D1 access plus Node.js/npm.

1. Install Wrangler: `npm install -D wrangler`
2. Authenticate: `npx wrangler login`
3. Create database: `npx wrangler d1 create spidernet-index`
4. Replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` in `wrangler.jsonc` with the returned ID.
5. Apply schema: `npx wrangler d1 migrations apply spidernet-index --remote`
6. Deploy: `npx wrangler deploy`

The D1 database has been created and the migration applied. Its database ID is configured in `wrangler.jsonc`. The cron schedule runs every 5 minutes and processes a small batch. To enable GitHub Actions deployment, add repository Actions secrets named `CLOUDFLARE_API_TOKEN` (with Workers Scripts edit and D1 permissions) and `CLOUDFLARE_ACCOUNT_ID`, then push to `main` or run the workflow manually. Cloudflare Cron Triggers execute scheduled handlers, but this does not guarantee uninterrupted 24/7 availability; check current account limits and logs before scaling.

## API
- `GET /api/health`
- `GET /api/stats`
- `GET /api/search?q=term&limit=10`

Add more seeds by inserting URLs into `crawl_queue` with D1 SQL:
```sql
INSERT OR IGNORE INTO crawl_queue(url,priority,discovered_from)
VALUES ('https://example.org/',50,'manual-seed');
```


## Public archive

- Cloudflare Pages: https://spidernet-227.pages.dev
- API and crawler: https://spidernet.araratavetisyan777999.workers.dev
- Database export: https://spidernet.araratavetisyan777999.workers.dev/api/export

The Pages dashboard uses the Worker API for search, link browsing, crawler activation, and CSV export.
