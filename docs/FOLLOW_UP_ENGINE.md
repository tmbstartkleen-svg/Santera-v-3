# Santera Follow-Up Engine

## Purpose

Santera must make it difficult for opportunities, recalls, visits, proposals, and relationships to go cold. Every meaningful activity should support a dated follow-up with a clear owner, objective, and next action.

The Follow-Up Engine should work across Facility 360, Outreach Center, recalls, construction projects, opportunities, visits, and the executive dashboard.

## Required follow-up fields

Every follow-up should store:

- Follow-up title
- Follow-up type
- Due date
- Due time
- Time zone
- Assigned user
- Priority
- Status
- Related facility
- Related contact
- Related opportunity, recall, project, email, visit, or proposal
- Objective
- Notes
- Reminder schedule
- Created by
- Created date
- Completed date
- Outcome
- Next follow-up date

## Follow-up types

Supported types should include:

- Email
- Phone call
- Plant visit
- Virtual meeting
- Proposal follow-up
- Quote follow-up
- Recall follow-up
- Construction update
- Contact verification
- Relationship check-in
- Internal review
- Custom

## Statuses

Use clear workflow statuses:

- Scheduled
- Due today
- Overdue
- Completed
- Rescheduled
- Cancelled
- Waiting on customer
- Waiting on internal team

## Date selection behavior

The user must be able to:

- Select an exact date and time
- Choose a time zone
- Pick a quick date option
- Set recurring follow-ups
- Add one or more reminders
- Reschedule without losing history

Suggested quick options:

- Tomorrow
- In 2 business days
- In 5 business days
- In 7 days
- In 14 days
- In 30 days
- Custom date

## Automatic follow-up prompts

Santera may suggest a date based on the activity, but the user must approve it.

Suggested defaults:

| Trigger | Suggested follow-up |
|---|---|
| New business email sent | 5 business days |
| Recall outreach sent | 2 business days |
| Plant visit completed | 2 business days |
| Proposal submitted | 7 days |
| Quote submitted | 7 days |
| Construction project identified | 30 days |
| Contact marked unverified | 3 business days |
| Email bounced | Same day contact-verification task |
| No facility interaction for 90 days | Relationship check-in |
| Customer requests a later date | Use the requested date |

These are defaults only and must remain editable.

## Outreach integration

After an email is approved and sent, Santera should immediately prompt:

```text
Schedule follow-up?

Date: [selected date]
Time: [selected time]
Type: Email follow-up
Assigned to: [current user]
Objective: Confirm receipt and request next step
```

The user should be able to:

- Accept the suggested date
- Change the date
- Skip follow-up
- Make it recurring
- Add a calendar event

The sent email and scheduled follow-up must both appear in Facility 360.

## Visit integration

When a visit is logged, the completion screen should require one of the following:

- Schedule a follow-up
- Mark no follow-up needed and provide a reason

Suggested visit follow-ups:

- Send recap
- Provide requested information
- Schedule second visit
- Prepare proposal
- Verify decision-maker
- Review sanitation scope
- Check transition timeline

## Recall integration

A recall-related follow-up must include:

- Recall record
- Facility or company
- Contact
- Outreach date
- Follow-up date
- Outreach objective
- Source record
- Notes on what may and may not be stated

Santera must not imply that a specific facility caused a recall unless the source record establishes that fact.

## Dashboard views

The main dashboard should include:

### Overdue

- Sorted by oldest due date first
- Highlight critical and high-priority items
- Show facility, contact, type, and owner

### Due today

- Sorted by time
- Support one-click complete, reschedule, email, call, or open Facility 360

### Upcoming

- Next 7 days by default
- Filter by owner, territory, facility, type, and priority

### Waiting

- Waiting on customer
- Waiting on internal team
- Show the next review date

## Facility 360 integration

Facility 360 should display:

- Next follow-up date
- Current follow-up owner
- Follow-up type
- Days until due
- Overdue state
- Recent completed follow-ups
- Full follow-up history

The next follow-up should appear in the command strip and relationship health section.

## Completion workflow

When a follow-up is completed, require or prompt for:

- Outcome
- Notes
- Status change
- Opportunity stage change, when applicable
- Next action
- Next follow-up date

Completion options:

- Completed, no further action
- Completed, create next follow-up
- Reschedule
- Waiting on customer
- Waiting on internal team
- Cancelled

## Recurring follow-ups

Support recurrence for long-term relationship management:

- Weekly
- Every 2 weeks
- Monthly
- Quarterly
- Custom interval

Recurring follow-ups should create the next occurrence only after the current one is completed or intentionally skipped, preventing duplicate open tasks.

## Reminder behavior

Each follow-up may include reminders such as:

- At start time
- 1 hour before
- 1 day before
- 3 days before
- 1 week before
- Custom

Reminder channels may include:

- In-app
- Email
- Push notification
- Connected calendar

## Calendar integration

Follow-ups should optionally sync with Google Calendar or another approved calendar provider.

Calendar records should include:

- Facility name
- Contact
- Follow-up type
- Objective
- Facility address
- Link to Facility 360
- Related email, recall, project, opportunity, or visit

Changes in Santera should update the connected calendar event when supported.

## Audit history

Santera should preserve:

- Original due date
- Every reschedule
- Who changed the date
- Change timestamp
- Completion time
- Outcome
- Cancellation reason

The current due date should be visible, while the full history remains available in the timeline.

## Data model direction

Potential entities:

- `follow_ups`
- `follow_up_links`
- `follow_up_reminders`
- `follow_up_recurrence_rules`
- `follow_up_status_history`
- `calendar_sync_records`

Suggested core fields for `follow_ups`:

```text
id
facility_id
contact_id
opportunity_id
recall_id
project_id
visit_id
email_message_id
title
follow_up_type
objective
priority
status
due_at
time_zone
assigned_to
notes
outcome
completed_at
created_by
created_at
updated_at
```

## Delivery phases

### Phase 1 — Dated follow-ups

- Add due date and time
- Add follow-up type
- Add owner, priority, status, and objective
- Show overdue, due today, and upcoming
- Display next follow-up in Facility 360

### Phase 2 — Activity integration

- Prompt after email sends
- Prompt after visit completion
- Link follow-ups to recalls, projects, and opportunities
- Create next follow-up from completion workflow

### Phase 3 — Reminders and recurrence

- Add reminders
- Add recurring follow-ups
- Add waiting states
- Add reschedule history

### Phase 4 — Calendar synchronization

- Connect approved calendar provider
- Create and update calendar events
- Add reminder synchronization
- Add calendar audit status

## Acceptance criteria

The Follow-Up Engine is ready when:

- Every follow-up has a selectable date and time.
- Follow-ups can be linked to a facility and contact.
- Email and visit workflows prompt for a follow-up date.
- Overdue, due today, and upcoming views are available.
- Users can complete, reschedule, cancel, or create the next follow-up.
- Facility 360 shows the next follow-up.
- Reschedule history is preserved.
- Suggested dates remain editable and require user approval.
- Calendar synchronization is optional rather than required for core use.
