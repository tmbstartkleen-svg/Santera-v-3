# Santera Enterprise

Santera is being built as the operating system for food safety, sanitation execution, compliance, and sanitation-specific business development.

The current primary implementation branch is `development`.

Santera is designed for contract sanitation providers, food manufacturers, executives, regional managers, site managers, FSQA, operations, maintenance, customers, and auditors.

## Commercial focus

Santera should keep three business-development pillars visible in the product, data model, and documentation:

- Sales growth by territory: CRM opportunities, contacts, follow-ups, route planning, pipeline value, weighted forecast, and account ownership by state or assigned region.
- USDA/FDA recall intelligence: official-source recall and public-health-alert records sorted by importance and newest date, with filters for USDA, FDA, or both.
- New construction and expansion: public-source discovery for new plants, expansions, openings, groundbreakings, startup windows, and high-value food-manufacturing projects that should be verified for outreach.

Santera should still open as a full sanitation operating system first. Sales is a highlighted executive growth section, not a replacement for sanitation execution.

## Included

- Executive Command Center and Mission Control
- Daily food-news opening brief from public source-linked RSS search results
- Facility 360 digital twin workspace
- Sanitation Operating System for environmental monitoring, ATP, APC/micro data, SSOPs, MSS, pre-op, NR/CAPA, LOTO, verification, chemicals, equipment, workforce, audits, documents, and workflow foundations
- Dashboard focus selector for daily food news, full OS, sanitation, sales, and USDA/FDA recall views
- Sanitation-specific CRM with opportunity pipeline, outreach drafts, contacts, territory command, and revenue forecasting
- Territory-separated sales and business development by state/region
- GIS map for facilities, FDA recalls, USDA recalls, construction signals, favorites, route stops, nearby records, and territory filters
- Integration Center for Microsoft 365, Outlook Mail, Outlook Calendar, Teams, SharePoint, OneDrive, Excel, Apple Calendar, PDF, and future providers
- Calendar Command with free `.ics` export for Apple Calendar and Outlook
- Data governance and license documentation
- Connectivity audit separating live, D1-backed, browser-local, and setup-only data paths
- Server-backed CRM and sanitation operating records with browser fallback
- Live FDA food enforcement/recall proxy
- Live USDA FSIS recall proxy
- March 1, 2026 recall cutoff in the interface
- Priority-first and newest-first sorting
- Nationwide new-construction and expansion-intelligence discovery from public news RSS searches
- New plant, expansion, groundbreaking, and opening signals
- One-click conversion of recall or construction intelligence into a facility record
- Shared facility, contact, and timeline-note database with Cloudflare D1
- Device-storage fallback
- Territory map and visit route optimizer
- PWA support for iPhone and MacBook

## Free-mode strategy

Santera should remain usable without paid services during the current build phase:

- React frontend
- Cloudflare Pages and Functions
- Cloudflare D1 / SQLite
- Public FDA and USDA recall sources
- Public food-news RSS discovery
- Public construction and expansion discovery
- Browser-local CRM drafts where server APIs are not connected yet
- `.ics` calendar export for Apple Calendar and Outlook
- Microsoft Graph adapters documented and UI-ready, but not requiring tenant connection to run locally

## Important construction-data note

The construction feed discovers public announcements nationwide through multiple focused public-news searches, including searches aimed at food-industry and economic-development publications. It is a prospecting discovery layer, not a licensed construction database. Every lead must be verified at its linked source before outreach.

## Deploy

See `DEPLOY-CLOUDFLARE.md`.

## Build 17 migration

Build 17 adds the territory CRM, business-development signals, calendar, sync-state, external-link, and data-usage policy tables.

For a new database, run the full schema:

```bash
npx wrangler d1 execute santera-db --local --file=./schema.sql
npx wrangler d1 execute santera-db --remote --file=./schema.sql
```

For an existing database already through Build 16, run:

```bash
npx wrangler d1 execute santera-db --local --file=./BUILD-17-MIGRATION.sql
npx wrangler d1 execute santera-db --remote --file=./BUILD-17-MIGRATION.sql
```

## Test gates

```bash
cd frontend
npm test
npm run build
```

See `docs/PHASE_TEST_PLAN.md`.

## Connectivity audit

See `docs/SANTERA_CONNECTIVITY_AUDIT.md` for the current status of every major data path. The app now loads recalls and construction intelligence live-first, then falls back to cached D1 records when live public sources fail.

## Build 18 server-backed CRM and Sanitation OS

Santera now includes D1-backed APIs for the two highest-priority operating areas:

- `/api/crm`: opportunities, contact intelligence, outreach templates, email drafts, and CRM activity history.
- `/api/sanitation`: EM, ATP, APC/micro, SSOP, MSS, LOTO, pre-op, NR/CAPA, verification, documents, and module records.

Apply `migrations/004_crm_sanitation_records.sql` or `BUILD-18-MIGRATION.sql` to create the new tables. The CRM, Sanitation OS, and Executive Command dashboard hydrate from these APIs and keep browser local storage as a free fallback when D1 is not available.

## Build 19 Signal-to-Action Command Center

Build 19 closes the loop between intelligence and accountable operating work:

- Ranks FDA/USDA recalls, construction opportunities, and sanitation exceptions by source, severity, recency, facility fit, and business value.
- Creates CRM opportunities, facility assignments, NR/CAPA corrective actions, and calendar visits from one command workspace.
- Records recommendations, owners, linked downstream records, outcomes, dismissals, and supervisor verification in D1.
- Preserves browser-local action state when D1 is unavailable without erasing existing work.

The API is available at `/api/action-center`. Apply `migrations/005_action_center.sql` (or `BUILD-19-MIGRATION.sql`) to add `action_signals`, `action_recommendations`, `action_assignments`, and `action_outcomes`.

## Build 20 Gold Workplace

Build 20 turns Santera into a more approachable company work platform:

- A unified black-and-gold visual system across Mission Control, Route Center, Expansion Intelligence, Team & Admin, the shell, Santera branding, and Santera AI.
- A dashboard workspace launcher replaces the duplicate bottom letter rail while retaining the full sidebar.
- A shared D1-backed Santera AI Workstation where organization users can join workspaces and preserve grounded company discussions.
- A delegated Planner with assignees, priorities, due dates, reminders, notifications, calendar records, ICS export, and Microsoft/Apple connection readiness.
- Facility intelligence fields for in-house, contract, or hybrid sanitation and the known sanitation provider/source.
- Organization-chart file staging, browser preview, and structured reporting relationships in Team & Admin.

Apply `migrations/006_gold_workplace_foundation.sql`. Provider writes remain approval- and connection-dependent: Santera records and ICS work now; Graph, Teams, Planner/To Do, SharePoint/OneDrive, and provider calendar sync activate only after authorized connections are configured.

## Build 21 Elite Theme System

Build 21 replaces fragmented page palettes with one final theme layer loaded after every module stylesheet. Every workspace now shares near-black surfaces, graphite and light-gray accents, gold display typography, consistent tables/forms/tabs, and lift-plus-glow interactions for actionable buttons and links. Gold carries command and priority meaning, while critical states retain a red edge for safety. The former floating letter-action rail is removed from the application and force-hidden by the theme for backward compatibility.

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
- Have the dedicated `LICENSE` file reviewed by a qualified attorney before any public release.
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
