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
| Territory Command | Loaded facilities, recalls, projects, and D1-backed CRM opportunities with local fallback | Mixed | Add territory ownership workflows, lead verification, and account hierarchy. |
| CRM | `/api/crm` with D1 opportunities, contacts, templates, drafts, and activities; browser fallback remains active | D1-backed | Add full pipeline activities, account hierarchy, external CRM sync, and Microsoft approval workflows after OAuth. |
| Sanitation OS | `/api/sanitation` with D1 EM, ATP, APC/micro, SSOP, MSS, LOTO, NR/CAPA, verification, documents, and module records; browser fallback remains active | D1-backed | Add signatures, attachments, import/export gates, audit history, and role-based approvals before operational deployment. |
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

## Build 18 Server-Backed Operating Data

- Added `/api/crm` for shared CRM opportunities, contact intelligence, outreach templates, email drafts, and CRM activity history.
- Added `/api/sanitation` for shared sanitation operating records across EM, ATP, APC/micro, SSOP, MSS, LOTO, pre-op, NR/CAPA, verification, documents, and related modules.
- Added Build 18 D1 migration tables:
  - `crm_contacts`
  - `crm_outreach_templates`
  - `crm_email_drafts`
  - `crm_activities`
  - `sanitation_records`
- CRM, Sanitation OS, and the Executive Command dashboard now hydrate from the APIs and keep browser local storage as a fallback.

## Highest Priority Next Build Items

1. Controlled operational trust: signatures, attachments, import/export validation, audit history, and role-based approvals for sanitation records.
2. Sales execution depth: pipeline activities, account hierarchy, territory ownership, lead verification, and Microsoft approval workflows.
3. Recall release gates: automated tests for newest-first sorting, FDA/USDA/both filtering, official source URLs, and priority ranking.
4. Integration security: Microsoft OAuth registration, Graph scopes, server-only token storage, and explicit not-connected states.
5. Map reliability: exact vs approximate coordinate labeling, source badges, and lead verification state.
