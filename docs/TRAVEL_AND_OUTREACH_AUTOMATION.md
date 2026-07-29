# Santera Travel Intelligence and Verified Outreach Automation

## Purpose

Santera must support both field travel planning and fast, compliant outreach for new business opportunities and recall-related intelligence.

This capability has two connected parts:

1. Travel Intelligence around selected facilities.
2. Verified Outreach Automation with human approval before sending.

## Travel Intelligence

When a user selects a facility or builds a route, Santera should show nearby travel and lodging options.

### Required nearby categories

- Airports
- Hotels
- Restaurants
- Short-term rentals, including Airbnb-style listings where available through an approved source

### Core behavior

For each selected facility or route stop, show:

- Nearest commercial airports
- Distance and estimated drive time to each airport
- Nearby hotels
- Nearby restaurants
- Nearby short-term rental options
- Distance from the facility
- Estimated travel time
- Map link
- Phone number and website when available
- User notes and saved favorites

### Route-level behavior

For multi-stop trips, Santera should support:

- Best arrival airport
- Best departure airport
- Lodging near the route center or final stop
- Restaurants near the selected hotel or facility
- Estimated total travel time
- Suggested overnight stop when the route is too long for one day

### Data and source guardrails

- Use approved mapping, travel, hotel, restaurant, airport, and short-term-rental data sources.
- Preserve source attribution and retrieval time.
- Do not present stale prices or availability as current.
- Do not imply a booking is confirmed unless a connected booking provider confirms it.
- Short-term rental availability may require external links rather than direct booking.

## Verified Outreach Automation

Santera must support email outreach for:

- New business opportunities
- Recall-related outreach
- Construction or expansion opportunities
- Follow-up after visits
- Relationship maintenance

The goal is to reduce outreach preparation to a verified review-and-send workflow.

## Recipient verification

Before an email can be marked ready to send, Santera should verify the recipient address as strongly as possible.

### Verification workflow

1. Identify the intended role or contact.
2. Retrieve candidate email addresses from approved sources.
3. Confirm the domain belongs to the company.
4. Validate email format.
5. Check for duplicates and prior bounces.
6. Record the verification source and date.
7. Assign a verification status.
8. Require human review before send.

### Suggested verification statuses

- Verified
- Likely valid
- Unverified
- Invalid
- Previously bounced
- Do not contact

### Important guardrails

- Never fabricate an email address and label it verified.
- Guessed addresses must be clearly marked as guessed or unverified.
- Do not send to invalid, bounced, or do-not-contact recipients.
- Store source, verification method, verification timestamp, and confidence.
- Require user approval before sending any AI-generated message.
- Preserve an audit log of edits, approvals, and sends.

## Three email creation options

Every outreach flow must provide exactly these three starting options.

### Option 1 — Use an existing template

The user selects from approved saved templates.

Examples:

- New business introduction
- Recall-related plant visit request
- Construction or expansion outreach
- Follow-up after a site visit
- Re-engagement
- Networking introduction

The system should merge verified fields such as:

- Contact name
- Role
- Company
- Facility
- City and state
- Opportunity or recall context
- Sender name and title
- Approved company credentials

The user must preview the final merged email before sending.

### Option 2 — Write a new email

The user writes the subject and body manually.

Santera should still provide:

- Recipient verification status
- Facility and contact context
- Spellcheck
- Missing-field warnings
- Risk warnings for unsupported claims
- Preview before send

The user may save the message as a reusable template.

### Option 3 — Generate with AI

The user selects the outreach purpose and tone, and Santera drafts the email using verified facility, contact, relationship, recall, and opportunity data.

The AI draft must:

- Use only approved and verified facts
- Clearly avoid implying responsibility for a recall without evidence
- Avoid unsupported claims about sanitation problems
- Avoid inventing names, titles, prices, savings, or operational facts
- Match the selected tone and objective
- Include a suggested subject line
- Show the evidence used to create the draft

The message must remain in Draft status until the user reviews and approves it.

## Required review screen

Before sending, the screen should show:

- To
- CC and BCC
- Recipient verification status
- Company and facility
- Contact role
- Subject
- Email body
- Template or AI source
- Supporting facility signals
- Warnings
- Attachments
- Sender identity
- Final approval checkbox
- Send button

The Send button should remain disabled when:

- The recipient is invalid
- The address previously bounced
- The recipient is marked do not contact
- Required fields are missing
- An AI-generated draft has not been reviewed
- The user has not approved the final version

## Suggested workflow

```text
Opportunity or recall signal
        ↓
Open Facility 360
        ↓
Select verified contact or find contact
        ↓
Verify recipient address
        ↓
Choose email option:
  1. Existing template
  2. Write new
  3. Generate with AI
        ↓
Review and edit
        ↓
Approve final version
        ↓
Click Send
        ↓
Log email in Facility 360 timeline
        ↓
Create follow-up task
```

## Template management

Templates should support:

- Name
- Purpose
- Subject
- Body
- Allowed merge fields
- Audience or role
- Status: Draft, Approved, Archived
- Owner
- Version
- Created date
- Last updated date
- Approval history

Only approved templates should appear in the one-click outreach list.

## Email activity tracking

After sending, Santera should record:

- Sender
- Recipient
- Subject
- Template or AI draft used
- Send timestamp
- Delivery status
- Bounce status
- Reply status when available
- Related facility
- Related contact
- Related opportunity, recall, or project
- Follow-up task

## Data model direction

Future entities may include:

- `airports`
- `travel_places`
- `facility_travel_options`
- `trip_plans`
- `email_templates`
- `email_template_versions`
- `email_drafts`
- `email_recipients`
- `email_verifications`
- `email_messages`
- `email_events`
- `outreach_approvals`

Add these only through versioned migrations as implementation requires them.

## Delivery phases

### Phase 1 — Travel visibility

- Add airports to the existing nearby restaurants, hotels, and short-term rental plan.
- Show distance, drive time, map link, phone, and website.
- Add facility-level travel recommendations.

### Phase 2 — Template-based outreach

- Add approved email templates.
- Add merge fields.
- Add recipient verification status.
- Add preview and human approval.
- Log sent emails to Facility 360.

### Phase 3 — Manual and AI drafting

- Add the three-option composer.
- Add manual drafting.
- Add AI drafting based only on verified context.
- Add evidence and warning panels.

### Phase 4 — Connected sending and tracking

- Connect an approved email provider.
- Support send, delivery, bounce, and reply tracking.
- Add follow-up task automation.
- Add audit logs and permissions.

## Acceptance criteria

This capability is ready when:

- Airports appear alongside hotels, restaurants, and short-term rentals.
- A user can begin outreach from a facility, recall, project, or opportunity.
- The user sees recipient verification status before composing.
- The composer offers the three required options.
- AI-generated emails cannot send without user review and approval.
- Sent email activity appears in the Facility 360 timeline.
- The system never labels a guessed email as verified.
- Every send is auditable.
