# Santera v0.2 — Free Food Facility Intelligence

Santera is a Cloudflare Pages application for contract-sanitation prospecting.

## Included

- Live FDA food enforcement/recall proxy
- Live USDA FSIS recall proxy
- March 1, 2026 recall cutoff in the interface
- Priority-first and newest-first sorting
- Nationwide construction-intelligence discovery from public news RSS searches
- New plant, expansion, groundbreaking, and opening signals
- One-click conversion of recall or construction intelligence into a facility record
- Shared facility, contact, and timeline-note database with Cloudflare D1
- Device-storage fallback
- Territory map and visit route optimizer
- PWA support for iPhone and MacBook

## Important construction-data note

The construction feed discovers public announcements nationwide through multiple focused public-news searches, including searches aimed at food-industry and economic-development publications. It is a prospecting discovery layer, not a licensed construction database. Every lead must be verified at its linked source before outreach.

## Deploy

See `DEPLOY-CLOUDFLARE.md`.

## v0.3 automatic database ingestion

Santera now calls `/api/sync` when **Refresh Intelligence** is used and on initial app startup. The sync:

- Imports FDA food enforcement recalls beginning March 1, 2026.
- Imports USDA FSIS recall and public-health-alert records beginning March 1, 2026 when dates are available.
- Creates or updates facility leads from recall firms.
- Deduplicates facilities by normalized firm name, city, and state.
- Stores recall history in `recall_events`.
- Stores nationwide construction announcements in `construction_projects`.
- Records each import in `sync_runs`.
- Skips repeat imports when a successful sync completed in the previous 15 minutes.

After replacing an older version, rerun both schema commands:

```bash
npx wrangler d1 execute santera-db --local --file=./schema.sql
npx wrangler d1 execute santera-db --remote --file=./schema.sql
```

Test locally:

```text
http://localhost:8788/api/sync?force=1
http://localhost:8788/api/recalls
http://localhost:8788/api/projects
http://localhost:8788/api/facilities
```


---

# Project Ownership & Licensing Notice

**Project:** Santera Facility Intelligence Platform

**Primary Builder / Project Owner:** Travis Blevins

Copyright (c) Travis Blevins. All rights reserved.

This repository contains proprietary software, business logic, workflows, designs, documentation, and data models created for the Santera Facility Intelligence Platform.

Unless otherwise licensed in writing by the copyright holder:
- No commercial use is permitted.
- No redistribution is permitted.
- No resale or sublicensing is permitted.
- No copying of substantial portions of this project is permitted except as allowed by applicable law.
- Third-party open-source components remain subject to their own licenses.

Future recommendation:
- Add a dedicated LICENSE file before any public release.
- Maintain a CONTRIBUTORS file documenting ownership of contributions.
- Keep API keys, customer data, and credentials out of source control.
- Add a NOTICE file if distributing enterprise builds.

## Build 14 — Enterprise Collaboration & Administration

This snapshot adds the enterprise collaboration foundation:

- Organization and user records
- Role and territory metadata
- Facility assignments
- In-app notifications
- Company activity feed
- Audit log
- Administration and permission-model guidance

The role model is intentionally separated from authentication. Before any public or multi-user production launch, enforce identity and authorization at the Cloudflare API boundary (for example with Cloudflare Access or another trusted identity provider). Front-end role labels alone are not security controls.

## Build 15 — Automation, Grounded AI, and Integration Hub

Build 15 adds an operational automation foundation centered on verified Santera records:

- Configurable workflow records with active, draft, and paused states
- Manual workflow execution with durable run history
- A production-safe starter rule that creates follow-up tasks after 45 days without a recorded visit
- A deterministic executive assistant for facilities, overdue tasks, visits, recalls, and construction projects
- Record-level citations returned with assistant answers
- Integration readiness records for Gmail, Microsoft 365, QuickBooks, and DocuSign
- Import-job and assistant-query audit tables

Apply `BUILD-15-MIGRATION.sql` to an existing D1 database before using the new page.

### Security guardrails

The integration catalog is architectural scaffolding. Do not store OAuth client secrets or provider refresh tokens in D1 as plain text. Production connectors should use Cloudflare secrets, encrypted token storage, least-privilege scopes, and authenticated API authorization.

## Build 16.2 — Navigation & Productivity

Santera now includes a keyboard-first global command center. Press **Ctrl/Cmd + K** to search facilities, recalls, construction projects, modules, saved searches, and quick actions. Saved searches are stored in the browser, and G-key navigation shortcuts speed up common workflows. See `BUILD-16.2-NOTES.md`.
