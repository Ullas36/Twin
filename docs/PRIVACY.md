# Privacy and data map

| Data | Where it lives | Leaves the device? | Kept for |
|---|---|---|---|
| Task text and steps | Device | Only when Private mode is off and the cloud planner is used. It isn't stored by default. | Device only |
| Window titles and app names (desktop) | Device memory | Never | The current check only |
| Camera (optional, future) | Device | Never | Not kept |
| Session counts and minutes | Postgres | Yes | 12 months, then rolled into aggregates |
| OAuth tokens | Postgres, encrypted | Yes | Until the user disconnects or deletes their account |
| Calendar events | Not stored | Passed through to the device | Not kept |
| Ticket titles and bodies | Not stored | Passed through to the device | Not kept |
| Campus group label (for example "Year 1") | Postgres | Yes, and only if the student sets it | Same as sessions |

## Third-party scopes (read-only)
- Google: `calendar.events.readonly`
- Microsoft: `Calendars.Read`, `offline_access`
- Atlassian: `read:jira-work`, `offline_access`
- GitHub: `repo`. This is broader than we need. Before general availability we'll move to a GitHub App with `issues:read` (ADR-0004).

## User rights
Users can export all their data (`GET /v1/me/export`) and delete it (`DELETE /v1/me`). Both
work under India's DPDP Act, GDPR and FERPA.
