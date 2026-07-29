# Santera Facility 360

## Purpose

Facility 360 is the authoritative workspace for every food manufacturing facility in Santera. It combines verified facility attributes, relationship activity, recalls, construction signals, visits, tasks, notes, contacts, routing, and explainable opportunity intelligence in one operating view.

The workspace must help a user answer five questions quickly:

1. What is this facility?
2. What verified intelligence is connected to it?
3. What is the current relationship status?
4. Why is Santera prioritizing it?
5. What should happen next?

## Product principles

- **Verified before inferred:** Clearly distinguish stored facts, matched external signals, and recommendations.
- **Explainable scoring:** Every score contribution must be visible and reproducible.
- **Facility-centered:** Contacts, recalls, projects, notes, tasks, visits, and route activity connect through the facility record.
- **Action-oriented:** Every view should guide the user toward a defensible next action.
- **Progressive completeness:** Missing data should be shown as an opportunity to improve the record, not silently hidden.
- **Mobile-ready:** Core actions must remain usable on an iPhone-sized viewport.

## Current foundation

The existing `FacilityDrawer` already provides:

- Facility profile details
- Contacts and decision-makers
- Visit history and visit logging
- Tasks and follow-ups
- Unified activity timeline
- CRM notes
- Recall and construction signal matching
- Deterministic opportunity scoring
- Explainable score reasons
- Recommended next action
- Route planner integration

Facility 360 should evolve this foundation rather than replacing it.

## Target information architecture

### 1. Executive summary

The opening view should display:

- Facility name and location
- Parent company
- Facility status and priority
- Opportunity score and score label
- Profile completeness
- Last verified activity
- Last visit
- Open and overdue tasks
- Known contacts
- Verified external signals
- Recommended next action

### 2. Facility profile

Store and display:

- Legal or operating name
- Parent company
- Address, city, state, ZIP code
- Latitude and longitude
- Facility phone
- Website
- Product category
- Products manufactured
- Estimated employees
- Number of shifts
- Operating schedule
- Facility size, when verified
- Current sanitation model
- Current provider, when lawfully and reliably documented
- Customer/prospect status
- Priority
- Territory owner
- Source and verification date for important fields

### 3. Relationship intelligence

Include:

- General Manager
- Plant Manager
- Operations Manager
- FSQA Manager
- Sanitation Manager
- Procurement or sourcing contact
- Contact verification status
- Relationship strength
- Last interaction
- Next planned interaction
- Known objections
- Commitments and follow-ups

### 4. Operational intelligence

Future-ready sections should support:

- Production areas
- Production lines
- Major equipment groups
- Sanitation windows
- Shift structure
- Allergen complexity
- Wet or dry processing classification
- High-risk zones
- Known expansion activity
- Digital Twin relationships

Operational fields must remain explicitly marked as verified, estimated, or unknown.

### 5. External intelligence

Connect verified records from:

- FDA recalls
- USDA FSIS recalls
- Construction and expansion projects
- Facility openings
- Capital investments
- Public company announcements
- Other approved food-manufacturing intelligence sources

Matching must preserve the original source, source URL, publication date, match method, and confidence.

### 6. Activity timeline

Combine:

- Notes
- Contacts added or updated
- Visits
- Tasks created or completed
- Recall signals
- Construction signals
- Status changes
- Priority changes
- Route additions
- Future email and calendar activity

Every event should include a timestamp, event type, author or source, and related record identifier.

### 7. Explainable opportunity intelligence

The score must remain deterministic until an approved explainable model replaces or augments it.

Each score should expose:

- Baseline score
- Individual positive and negative contributions
- Maximum contribution caps
- Source records supporting each contribution
- Calculation timestamp
- Scoring ruleset version
- Recommended next action
- Guardrails and uncertainty warnings

The platform must never present an unverified allegation as fact or imply that a facility caused a recall without evidence.

## Profile completeness

Facility 360 should calculate a separate completeness percentage. This must not be mixed into the opportunity score.

Suggested required fields:

- Facility name
- Full location
- Parent company
- Category
- Products
- Phone
- Website
- Employee estimate
- At least one verified contact
- At least one recorded activity

Suggested calculation:

```text
completeness = completed weighted fields / total weighted fields * 100
```

High-value fields such as location, category, and a verified decision-maker should carry more weight than optional descriptive fields.

## Data model direction

Facility 360 should eventually use the following entities:

- `facilities`
- `facility_attributes`
- `facility_sources`
- `contacts`
- `contact_verifications`
- `visits`
- `tasks`
- `notes`
- `timeline_events`
- `facility_signal_matches`
- `opportunity_scores`
- `opportunity_score_reasons`
- `territory_assignments`
- `facility_relationships`
- `production_areas`
- `production_lines`
- `equipment_assets`

Do not add all tables at once. Add them through versioned migrations as product features require them.

## Delivery phases

### Phase 1 — Stabilize the existing workspace

- Rename the user-facing workspace to Facility 360
- Add profile completeness
- Improve missing-data visibility
- Add a clear last-updated indicator
- Preserve current contact, visit, task, note, timeline, route, and intelligence behavior
- Add loading and error states for each data group

### Phase 2 — Verified relationships

- Add contact verification status
- Add standard food-manufacturing roles
- Add relationship strength and last-contact dates
- Add contact edit and archive actions
- Add duplicate-contact protection

### Phase 3 — Stronger intelligence matching

- Store explicit facility-to-signal match records
- Show match method and confidence
- Allow users to confirm or reject matches
- Stop relying exclusively on runtime name matching

### Phase 4 — Operational profile

- Add shifts, sanitation model, production areas, lines, and equipment groups
- Add source and verification metadata
- Introduce the first Digital Twin hierarchy

### Phase 5 — Enterprise intelligence

- Add territory ownership and permissions
- Add account hierarchy and multi-facility parent views
- Add forecasting and pipeline impact
- Add approved email and calendar integrations
- Add executive rollups

## Phase 1 acceptance criteria

Phase 1 is complete when:

- The workspace is visibly branded as Facility 360.
- A completeness percentage is calculated independently from opportunity scoring.
- Missing critical facility fields are clearly listed.
- Users can still add contacts, notes, tasks, and visits.
- Existing timeline, route, recall, construction, and score behavior remains functional.
- The interface remains usable at desktop, tablet, and mobile widths.
- No recommendation is presented without its supporting stored signals or rule explanation.

## Engineering guardrails

- Keep API contracts backward-compatible during Phase 1.
- Avoid destructive schema changes.
- Use versioned D1 migrations for database changes.
- Keep opportunity scoring logic pure and testable.
- Do not bury source attribution inside free text.
- Do not mix profile completeness with sales opportunity scoring.
- Do not add AI-generated claims to facility records without explicit review and provenance.

## Recommended next implementation task

Enhance `frontend/src/components/FacilityDrawer.jsx` and its stylesheet to complete Phase 1:

1. Change the heading from “Executive Facility Workspace” to “Facility 360.”
2. Add a deterministic profile-completeness calculation.
3. Display missing critical fields in the overview.
4. Add completeness to the command strip.
5. Preserve all existing functionality and APIs.

After implementation, add focused tests for the completeness calculation and run the frontend build before merging.