# Santera Connectivity Audit

Updated: 2026-08-06

This audit separates live public sources, Cloudflare D1 records, browser-local records, and setup-only integrations. Santera must not present local drafts or setup paths as connected enterprise data.

## Current Data Paths

| Area | Current path | Status | Next action |
| --- | --- | --- | --- |
| Executive Command | `/api/news`, live-first `/api/recalls?live=1`, live-first `/api/projects?live=1`, `/api/facilities` | Live + D1 | Add per-panel freshness timestamps and source failure badges. |
| Recall Intelligence | FDA openFDA food enforcement API and USDA FSIS recall API | Live-first | Keep source, date, importance, FDA, USDA, and combined filters as release gates. |
| Expansion Intelligence | Google News RSS discovery for food plant construction, openings, and expansions | Live-first | Add verification workflow before a lead can be marked outreach-ready. |
| Industry Sources | `/api/industry` official source registry with local fallback | Source registry | Expand registry as sanitation, FSMA, inspections, CDC, EPA, and industry resources are approved. |
| Facility 360 | Cloudflare D1 `facilities`, `contacts`, `facility_notes`, `facility_visits`, `facility_tasks`, `facility_timeline` | D1-backed | Complete geocoding and contact verification before field use. |
| GIS Map | D1 facilities plus loaded recall and construction props | Mixed | Distinguish exact coordinates from state/approximate coordinates in every map popup. |
| Territory Command | Loaded facilities, recalls, projects, and local CRM opportunities | Mixed | Move CRM opportunities to D1 so territory revenue is shared across users. |
| CRM | Browser `localStorage` opportunities, contacts, drafts, templates | Browser-local | Create D1 tables and APIs for opportunities, CRM contacts, templates, drafts, and activities. |
| Sanitation OS | Browser `localStorage` EM, ATP, APC/micro, SSOP, MSS, LOTO, NR/CAPA, verification, documents | Browser-local | Create server tables, import/export rules, audit history, and signatures before operational deployment. |
| Calendar | Generated in-browser events and ICS export | Free local output | Add D1 calendar events, then Microsoft Graph writeback after OAuth. |
| Integrations | `/api/automation` integration registry plus documentation links | Setup-only | Implement server-side Microsoft OAuth and encrypted token storage. |
| Team & Admin | D1 organization users, assignments, notifications, activity, audit log | D1 model | Add real identity enforcement at the API boundary before multi-user production. |
| Santera Copilot | Local deterministic analysis over loaded records | Grounded local | Add cited server-side assistant queries for controlled AI responses. |

## Fix Applied In This Pass

- Core app loading now tries live official recall and construction endpoints first:
  - `/api/recalls?live=1&limit=250`
  - `/api/projects?live=1&limit=250`
- If live sources fail, Santera falls back to the cached D1 endpoints:
  - `/api/recalls?limit=250`
  - `/api/projects?limit=250`
- This keeps USDA/FDA recalls and construction intelligence current without losing D1 resilience.

## Highest Priority Next Build Items

1. Server-backed CRM: opportunities, contacts, drafts, templates, activity timeline, and source-linked opportunity creation.
2. Server-backed Sanitation OS: environmental monitoring, ATP, APC/micro, SSOPs, MSS, LOTO, NR/CAPA, verification, documents, chemicals, training, audits, and signatures.
3. Recall release gates: automated tests for newest-first sorting, FDA/USDA/both filtering, official source URLs, and priority ranking.
4. Integration security: Microsoft OAuth registration, Graph scopes, server-only token storage, and explicit not-connected states.
5. Map reliability: exact vs approximate coordinate labeling, source badges, and lead verification state.
