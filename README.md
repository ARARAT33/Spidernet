# SpiderNet

An experimental search engine for publicly accessible web pages using Cloudflare Workers, D1 (SQLite + FTS5), Static Assets and a Cron Trigger.

## Features
- Starts with public seed URLs and discovers links from crawled HTML.
- Reads and caches each origin's robots.txt before crawling.
- Stores page titles, descriptions, language, text, domain and crawl timestamps.
- Provides full-text search, index statistics and health endpoints.
- Runs a bounded crawl batch every minute (up to 15 URLs per scheduled run by default).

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

The D1 database has been created and the migration applied. Its database ID is configured in `wrangler.jsonc`. The Worker Cron Trigger is configured for every minute and processes up to 15 queued URLs per run by default. This is a faster prototype setting, not a million-URLs/day guarantee; the Free plan's CPU/request limits, origin-site politeness, D1 throughput and fetch failures constrain actual throughput. To enable GitHub Actions deployment, add repository Actions secrets named `CLOUDFLARE_API_TOKEN` (with Workers Scripts edit and D1 permissions) and `CLOUDFLARE_ACCOUNT_ID`, then push to `main` or run the workflow manually. Cloudflare Cron Triggers execute scheduled handlers, but this does not guarantee uninterrupted 24/7 availability; check current account limits and logs before scaling.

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

The Worker-served homepage reads the public URL listing from the GitHub LinkDB index and daily JSONL files; crawler statistics and queue counts still come from the Worker API. LinkDB's GitHub Actions job checks for new URLs every 15 minutes and uploads daily deltas to Internet Archive. The archive stores URL records and manifests, not full page bodies.


## External page-body storage (Backblaze B2)

SpiderNet supports Backblaze B2 through its S3-compatible API. D1 remains the searchable URL/metadata index; full extracted page text is stored as JSON objects in a private B2 bucket. D1 keeps a short text excerpt for full-text search. Existing page bodies can be moved in batches without deleting the D1 rows.

Configure these Worker variables/secrets on the `spidernet` Worker:

- `B2_ENDPOINT` — the exact S3 endpoint shown on the B2 bucket page, e.g. `https://s3.us-west-004.backblazeb2.com`.
- `B2_REGION` — the bucket region, e.g. `us-west-004`.
- `B2_BUCKET` — the private bucket name.
- `B2_KEY_ID` — a bucket-scoped application key ID with read/write access.
- `B2_APP_KEY` — the matching application key secret.
- `MIGRATION_TOKEN` — a long random secret used only to authorize the one-time migration endpoint.

Do not use the Backblaze account password or master application key. Create a bucket-scoped key with only the access SpiderNet needs. Never put these values in GitHub source files or the public website.

After configuring the variables, call `POST /api/storage/migrate` with header `Authorization: Bearer <MIGRATION_TOKEN>`. Each request safely moves up to 20 existing pages. Repeat until the response says `complete: true`. New crawls will store full page bodies in B2 automatically. The endpoint `GET /api/storage/status` reports whether B2 is configured and how many pages have been archived.

- `GET /api/page?url=<encoded-url>` retrieves a page and its full body.
- `GET /api/export/full` downloads the full archive as newline-delimited JSON (JSONL), including queued URLs.
- `GET /api/export` downloads the metadata CSV.

B2's first 10 GB of storage is free. It is not unlimited: storage above 10 GB is billed, and download/API limits and rate safeguards still apply. See Backblaze's current [pricing](https://www.backblaze.com/cloud-storage/pricing) and [transaction pricing](https://www.backblaze.com/cloud-storage/transaction-pricing). The public website cannot configure the B2 account or create its private credentials; those must be created in the account console first.


## Permanent URL archive (LinkDB)

- GitHub URL ledger and daily deltas: https://github.com/ARARAT33/Linkdb
- Internet Archive collection target: https://archive.org/details/aweone

LinkDB stores daily deduplicated URL snapshots and upload manifests. The LinkDB GitHub Actions workflow uploads each day's new URLs as a separate dated item assigned to the `aweone` Internet Archive collection. Configure `IA_ACCESS_KEY` and `IA_SECRET_KEY` as Actions secrets in the LinkDB repository before scheduled uploads can succeed.
