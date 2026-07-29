# Santera Enterprise Integrations and PDF Architecture

## Objective

Santera must work inside the communication and productivity systems sanitation teams already use. The platform should not force Regional Managers, Site Managers, FSQA, plant leadership, or executives to abandon Microsoft 365, Teams, Outlook, Apple Calendar, or PDF-based customer workflows.

The integration layer should make Santera the sanitation system of record while allowing users to communicate, schedule, collaborate, and export evidence through familiar tools.

## Integration principles

1. Santera remains the authoritative sanitation record system.
2. External calendars and email systems synchronize activity without replacing the underlying Santera record.
3. Official sanitation records require controlled permissions and audit history.
4. External messages, meetings, and files should link back to the related facility, opportunity, SSOP, NR, CAPA, audit, visit, or project.
5. Users should be able to disconnect integrations and revoke access.
6. Credentials and tokens must never be stored in browser local storage.
7. Use least-privilege scopes and clear administrator consent.
8. Prevent duplicate events, emails, attachments, and calendar records through provider IDs and synchronization cursors.
9. PDF exports must be professional, tamper-evident where practical, and traceable to the source record and revision.

## Microsoft 365 integration

Microsoft integrations should use Microsoft Graph through a secure server-side OAuth 2.0 flow.

### Microsoft identity and single sign-on

Support:

- Sign in with Microsoft
- Microsoft Entra ID organizational accounts
- Tenant-level administrator consent
- User role mapping
- Optional automatic user provisioning
- Facility and region assignment after sign-in
- Account disablement when an employee loses access
- Conditional-access compatibility where supported by the customer's Microsoft tenant

Recommended Santera permissions remain independent of Microsoft job titles. A Microsoft-authenticated user still receives a Santera role such as Technician, Lead, Supervisor, Site Manager, Regional Manager, FSQA, Executive, Customer, or Auditor.

### Outlook email

The Outlook integration should support:

- Compose email from a facility, contact, opportunity, NR, CAPA, audit, meeting, or visit
- Send through the user's Microsoft mailbox after approval
- Save message metadata to the Santera timeline
- Link sent messages to accounts and contacts
- Create follow-up tasks from sent messages
- Capture replies through provider message IDs when authorized
- Open the original conversation in Outlook
- Use sanitation-specific templates
- Attach controlled Santera-generated PDFs
- Track draft, approved, sent, delivered where provider data permits, replied, and failed states
- Preserve a human-review step for AI-generated emails

Santera should not impersonate users or silently send outreach. The final user must approve the message unless an administrator has configured a narrowly defined automation with explicit controls.

### Outlook calendar

Support two-way synchronization for:

- Plant visits
- Sanitation assessments
- Customer reviews
- Audits
- Pre-op observation visits
- Corrective-action reviews
- Training sessions
- Chemical reviews
- Weekly sanitation meetings
- Sales calls
- Bid walkthroughs
- Travel blocks
- Follow-up reminders

Each Santera event should store:

- Santera event ID
- Microsoft event ID
- Calendar ID
- Sync status
- Last synchronized timestamp
- Organizer
- Attendees
- Time zone
- Recurrence
- Online meeting details
- Facility and opportunity links
- Conflict state

Users should be able to choose whether Santera is the master record or whether changes may synchronize in both directions.

### Microsoft Teams meetings

Support:

- Create a Teams meeting directly from Santera
- Add customer and internal attendees
- Attach a sanitation meeting agenda
- Link the meeting to the facility and related records
- Store meeting URL and organizer metadata
- Create a meeting record before the call
- Capture manual notes and action items afterward
- Store approved meeting summaries
- Assign action items with due dates
- Create follow-up emails or calendar events

Potential future capabilities, subject to customer tenant permissions and applicable law:

- Import meeting attendance reports
- Link recordings or transcripts stored in Microsoft systems
- Draft meeting summaries from approved transcripts

Santera must not automatically record meetings or ingest transcripts without explicit customer configuration, user awareness, and appropriate consent.

### Teams channels and notifications

Support configurable notifications to Teams channels or chats for:

- Critical pre-op failures
- Critical NRs
- Overdue CAPAs
- Recall matches
- Audit findings
- Chemical concentration failures
- Equipment sanitation risks
- Training expirations
- New high-priority business opportunities
- Bid deadlines

Notifications should contain a concise summary and a secure link to Santera. Sensitive sanitation details should not be exposed in the notification when the Teams destination has broader membership than the Santera record permissions.

### SharePoint and OneDrive

Support optional document connectivity for customers that retain files in Microsoft 365:

- Attach an existing SharePoint or OneDrive document to a Santera record
- Store a secure reference rather than duplicating the file when appropriate
- Import an approved file into Santera document control
- Export Santera PDFs to an authorized SharePoint folder
- Preserve source URL, provider file ID, version, and synchronization status
- Detect when a linked external file changes

Externally linked files must be clearly labeled as externally controlled unless they are imported into Santera's controlled-document workflow.

### Microsoft Excel

Support controlled import and export for transition from spreadsheets:

- Employee rosters
- Facility lists
- SSOP indexes
- MSS schedules
- Equipment lists
- Chemical inventories
- Training matrices
- Contact lists
- Open NR and CAPA records
- Prospect lists

Imports require validation, mapping preview, duplicate detection, error reporting, and an import audit record. Spreadsheet export should never be the only permanent record of an official sanitation workflow.

### Microsoft Power BI

Future enterprise support may include:

- Curated sanitation analytics datasets
- Read-only reporting views
- Scheduled refresh through controlled APIs
- Facility, region, and enterprise scorecards
- Row-level security aligned to Santera permissions

Santera's own dashboard remains the primary operational interface; Power BI is an optional executive analytics destination.

### Microsoft Power Automate

Future connector support can allow customers to trigger approved workflows from Santera events. All automation must use signed webhooks or secure APIs, idempotency keys, and a limited event catalog.

Example events:

- NR created
- CAPA overdue
- Audit completed
- Recall matched
- Facility visit scheduled
- Opportunity stage changed

## Apple Calendar integration

Apple Calendar interoperability should use standard iCalendar mechanisms rather than requiring a proprietary Apple-only backend.

Support:

- Download an `.ics` event from any Santera event
- Subscribe to a read-only Santera calendar feed with a revocable token
- Add plant visits, meetings, audits, training, and reminders to Apple Calendar
- Preserve time zone, recurrence, attendees, location, and notes
- Generate deep links back to Santera

For initial implementation, one-way export and subscription are safer and more reliable than two-way Apple Calendar synchronization. A later CalDAV integration can be evaluated if enterprise demand justifies the security and maintenance complexity.

## Google Calendar compatibility

Even when Microsoft is the primary integration, Santera should preserve provider-neutral calendar architecture. Google Calendar can be supported through the same internal calendar event model with provider adapters.

The provider-neutral model prevents business logic from being embedded directly into Outlook-specific code.

## Integration Center user experience

Santera should include an executive dark-theme Integration Center with:

- Connected application cards
- Microsoft 365
- Outlook Mail
- Outlook Calendar
- Microsoft Teams
- SharePoint / OneDrive
- Apple Calendar
- Google Calendar
- PDF and document settings
- Connection health
- Last synchronization
- Authorized account
- Permission summary
- Reconnect action
- Disconnect action
- Synchronization preferences
- Error history
- Admin-required badge

The user should immediately understand what is connected, what Santera can access, and what it cannot access.

## Unified Santera calendar

Santera needs an internal calendar even when no external provider is connected.

The Santera calendar should combine:

- Sanitation meetings
- Plant visits
- Audits
- MSS tasks
- CAPA due dates
- NR deadlines
- Training expirations
- Chemical reviews
- Customer follow-ups
- Bid walkthroughs
- Proposal deadlines
- Recall response milestones
- Travel

Views:

- Day
- Work week
- Week
- Month
- Agenda
- Facility calendar
- Regional calendar
- Personal calendar

Users should be able to filter by record type, facility, region, owner, customer, severity, and synchronization provider.

## Unified communication timeline

Every Facility 360, contact, and opportunity should show a chronological timeline containing:

- Outlook emails
- Santera emails
- Calls
- Teams meetings
- Calendar events
- Plant visits
- Notes
- PDFs
- Proposals
- NRs
- CAPAs
- Audit findings
- Follow-up tasks

Provider content should be represented by metadata and secure links according to authorization. Santera should avoid unnecessarily copying entire external mailboxes.

## PDF engine

PDF capability is mandatory across sanitation operations, compliance, customer communication, and business development.

### Required PDF outputs

Santera should generate professional PDFs for:

- SSOPs
- Master Sanitation Schedule
- Completed MSS records
- Pre-op inspection reports
- Post-op reports
- NR reports
- CAPA reports
- ATP reports
- Allergen verification reports
- Chemical concentration logs
- Equipment sanitation-risk reports
- Hygienic design assessments
- Training records and certificates
- Audit reports
- Audit response packets
- Recall and incident reports
- Customer complaint investigations
- Shift handoffs
- Meeting minutes
- Facility assessments
- Plant visit reports
- Executive sanitation summaries
- Proposals
- Scope-of-work documents
- Transition plans
- Bid packages

### PDF content standard

Every official PDF should support:

- Santera or customer branding
- Facility name
- Facility address
- Record number
- Document title
- Revision
- Effective date
- Record status
- Generated timestamp
- Generated by Travis Blevins or the actual authenticated user
- Page number
- Confidentiality classification
- Approval signatures
- Evidence photos
- Corrective actions
- Linked record identifiers
- QR code or secure verification URL
- Footer showing that the PDF is a generated representation of the controlled Santera record

### PDF generation rules

- Generate PDFs server-side for consistent rendering.
- Store a hash of official generated files where appropriate.
- Preserve the source-record revision used to generate the PDF.
- Do not silently replace a previously issued PDF.
- Allow regenerated versions while preserving history.
- Apply access permissions before generation and download.
- Watermark drafts and uncontrolled copies.
- Support customer-logo templates without changing the underlying controlled data.
- Optimize photos while retaining sufficient evidence quality.
- Support letter and A4 page sizes.
- Support portrait and landscape layouts.
- Support digital signature blocks.
- Support PDF/A evaluation for long-term record retention where required.

### PDF ingestion

Santera should also allow users to upload PDFs such as:

- Customer standards
- Existing SSOPs
- Audit reports
- Chemical documentation
- SDS documents
- Contracts
- Bid documents
- Facility maps
- Equipment manuals
- Regulatory correspondence

Uploaded PDFs need:

- Category
- Facility
- Owner
- Effective date
- Expiration date
- Version
- Approval status
- Confidentiality
- Retention rule
- Full audit history

Optional future AI extraction may suggest metadata or summarize a PDF, but it must never modify or reinterpret the original controlled document without human review.

## Core data model

Recommended integration tables:

- integration_connections
- integration_permissions
- integration_sync_cursors
- integration_sync_logs
- integration_errors
- external_identities
- calendar_events
- calendar_event_links
- calendar_attendees
- calendar_sync_states
- communication_threads
- communication_messages
- communication_links
- teams_meetings
- teams_notifications
- external_documents
- document_provider_links
- pdf_templates
- pdf_generation_jobs
- pdf_artifacts
- pdf_signatures
- webhook_subscriptions
- integration_audit_events

Every external object must store provider, provider tenant, provider object ID, provider version where available, last synchronized timestamp, and the related Santera entity.

## API boundaries

Suggested provider-neutral services:

- IdentityProviderService
- MailProviderService
- CalendarProviderService
- MeetingProviderService
- NotificationProviderService
- ExternalDocumentProviderService
- PdfGenerationService

Provider adapters:

- MicrosoftGraphAdapter
- AppleIcsAdapter
- GoogleWorkspaceAdapter

Santera business modules should call provider-neutral services rather than Microsoft Graph directly.

## Security requirements

- Encrypt access and refresh tokens at rest.
- Use server-side token exchange.
- Rotate encryption keys.
- Use state and PKCE in OAuth flows.
- Validate Microsoft tenant and user identity.
- Log connection, disconnection, send, synchronization, and export actions.
- Apply facility and organization authorization before returning external data.
- Sanitize HTML email content.
- Scan uploaded files.
- Use short-lived signed download URLs.
- Never expose provider secrets in frontend code.
- Revoke subscriptions when a connection is removed.
- Provide administrators with an integration access report.

## Delivery phases

### Phase 1

- Internal Santera calendar
- `.ics` event export for Apple Calendar and Outlook
- Professional PDF generation framework
- PDF upload and controlled document metadata
- Integration Center interface
- Provider-neutral database schema

### Phase 2

- Microsoft sign-in
- Outlook calendar connection
- Outlook email draft and send workflow
- Teams meeting creation
- Facility and opportunity timeline linking

### Phase 3

- Teams notifications
- SharePoint and OneDrive links
- Excel import and export
- Calendar two-way synchronization
- Microsoft webhook subscriptions

### Phase 4

- Google provider adapter
- Advanced Apple calendar subscription feeds
- Power BI datasets
- Power Automate connector
- Approved transcript and attendance workflows

## Acceptance standard

The integration implementation is successful when Travis Blevins or another authorized user can schedule a plant visit in Santera, place it on Outlook or Apple Calendar, create a Teams meeting, send an approved Outlook email, attach a controlled Santera PDF, and see the complete activity on the facility and opportunity timeline without losing the sanitation-specific record context.