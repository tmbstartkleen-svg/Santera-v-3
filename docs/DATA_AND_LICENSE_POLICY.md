# Santera Data and License Policy

## Ownership

Santera source code, data models, designs, scoring methods, CRM workflows, territory strategy, business-development process, outreach templates, and enriched datasets are proprietary to Travis Blevins unless a separate written license says otherwise.

## Data Categories

### Official Government Recall Data

FDA and USDA records are official-source records. Santera stores and displays them for food-safety awareness, sanitation risk review, and business-development context.

Restriction: Santera must not state or imply that a facility caused a recall unless the official source supports that statement.

### Public Construction and Expansion Intelligence

Construction and expansion records are public-source discovery leads.

Restriction: every lead must be verified at the linked source before outreach, forecasting, customer-facing reporting, or contract pursuit.

### Facility 360 Records

Facility 360 contains profiles, contacts, tasks, notes, visits, documents, equipment, sanitation areas, recalls, projects, and timelines.

Restriction: facility and relationship records are confidential business data.

### CRM and Territory Data

CRM opportunities, territory rankings, whitespace estimates, forecast values, outreach templates, follow-up timing, and relationship notes are proprietary business strategy.

Restriction: no copying, resale, redistribution, commercial reuse, or training use is allowed without written permission.

### Microsoft, Calendar, and Document Metadata

External integrations should store metadata, provider IDs, sync states, and secure links. Credentials and refresh tokens must not be stored in browser local storage or plain-text D1 rows.

Restriction: external tenant data belongs to the authorized tenant/user and must follow provider permissions and customer agreements.

## Public Release Guardrails

- Keep the repository private until the license, customer terms, and data-use rules are attorney-reviewed.
- Do not commit API keys, OAuth secrets, customer exports, tokens, private email data, or proprietary prospect files.
- Keep official-source attribution visible for recalls and public construction records.
- Use approval-first workflows for generated outreach.
- Treat enriched, scored, combined, and exported datasets as proprietary Santera outputs.
