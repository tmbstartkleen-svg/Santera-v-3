# Microsoft 365 launch checklist

Build 34 contains the authorization callback, encrypted token vault, destination registry, token refresh, and manual synchronization worker. It remains disabled until an authorized company administrator configures the Microsoft tenant.

## 1. Register the Entra application

Create a server-side web application registration in the company Microsoft Entra tenant. Register this exact production redirect URI:

`https://YOUR-SANTERA-DOMAIN/api/microsoft-365/callback`

Use delegated permissions and administrator consent for only the enabled Santera capabilities:

- `openid`, `profile`, `email`, `offline_access`
- `Calendars.ReadWrite` for Outlook Calendar and calendar-backed Teams meetings
- `Tasks.ReadWrite` for Microsoft Planner and To Do
- `Files.ReadWrite` for approved SharePoint/OneDrive uploads
- `Mail.ReadWrite` for Outlook drafts; Build 34 does not send mail

## 2. Configure encrypted runtime variables

Set these as encrypted Cloudflare Pages secrets, never ordinary source-controlled variables:

- `MICROSOFT_TENANT_ID`
- `MICROSOFT_CLIENT_ID`
- `MICROSOFT_CLIENT_SECRET`
- `MICROSOFT_TOKEN_ENCRYPTION_KEY` — a random value of at least 32 characters

Optionally set `MICROSOFT_REDIRECT_URI` when the runtime request origin differs from the registered production origin.

## 3. Authorize and configure

1. Open **Integrations → Connection setup**.
2. Verify all four runtime checks.
3. Select **Authorize Microsoft tenant** and complete administrator consent.
4. Configure Planner plan/bucket, To Do list, and SharePoint drive/folder identifiers under **Destinations**.
5. Map Santera users to their Microsoft user principal names.

## 4. Controlled release test

Use a non-critical internal task for the first test. Approve it into the Microsoft queue, select **Sync now**, verify the resulting Microsoft object and Santera execution record, and only then enable operational records.

Email creates a draft only. Provider writes require an approved queue item and a security administrator must manually start the worker.
