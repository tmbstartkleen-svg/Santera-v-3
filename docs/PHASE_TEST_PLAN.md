# Santera Phase Test Plan

## Phase Gate

Every build phase must pass a small verification set before being considered complete.

## Phase 1: Executive Product Foundation

Scope:

- Executive Command Center.
- Mission Control.
- CRM territory command.
- GIS and territory maps.
- Integration Center.
- Calendar Command with ICS export.
- Data and license documentation.

Checks:

```bash
cd frontend
npm test
npm run build
```

Manual review:

- Open Executive Command.
- Open CRM and the Territory Command tab.
- Open GIS Map and Territories.
- Open Calendar Command and download an ICS file.
- Open Integration Center.
- Open Data & License.

## Phase 2: Server-Backed CRM and Calendar

Scope:

- API endpoints for `crm_opportunities`, `territories`, and `calendar_events`.
- D1-backed CRUD.
- Import/export audit records.
- Opportunity-to-calendar linking.

Checks:

- Unit tests for scoring and territory grouping.
- API smoke tests for create, update, list, and validation failures.
- Production build.

## Phase 3: Microsoft Graph Adapters

Scope:

- Microsoft OAuth server flow.
- Outlook Calendar adapter.
- Outlook Mail approval/send adapter.
- Teams meeting adapter.
- SharePoint/OneDrive link metadata.

Checks:

- No tokens in browser storage.
- Least-privilege scopes documented.
- Failed sync states visible in Integration Center.
- Facility 360 timeline receives provider metadata only.

## Phase 4: Sanitation Workflow Runtime

Scope:

- Runtime execution for sanitation workflows.
- Escalations.
- Digital approvals.
- PDF output.
- Audit packets.

Checks:

- Workflow instance tests.
- Permission checks at API boundary.
- PDF artifact traceability.
- Audit log coverage.
