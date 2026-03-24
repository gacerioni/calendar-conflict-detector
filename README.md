# 📅 Calendar Conflict Detector

A zero-cost, zero-infrastructure Google Apps Script that automatically detects double-bookings in your Google Calendar and notifies you every morning before your day starts.

No GCP project. No API keys. No server. Just paste and run.

---

## What it does

Every day at 8am it scans your calendar for the next 7 days and finds any two accepted events that overlap. Then:

- **Internal conflict** (all attendees are `@your-domain.com`) → appends a `⚠️` warning note directly to the calendar event description so everyone on the invite can see it
- **External conflict** (any outside attendee) → flags it in a digest email sent to you for manual review

No events are declined automatically. You stay in control.

---

## Example digest email

```
Subject: ⚠️ 2 calendar conflict(s) detected

Hi Gabriel,

Found 2 scheduling conflict(s) in the next 7 days.

── INTERNAL (redis.com) — conflict note added to each event ──
1. [INTERNAL] "Team Standup" (Mon Mar 24, 9:00 AM BRT)
             ↔ "1:1 with Manager" (Mon Mar 24, 9:00 AM BRT)

── EXTERNAL — manual review needed ──
1. [EXTERNAL] "Customer Workshop" (Wed Mar 26, 2:00 PM BRT)
             ↔ "Demo Call" (Wed Mar 26, 2:00 PM BRT)

— Your calendar bot
```

---

## Setup

**Requirements:** A Google account (personal or Google Workspace). That's it.

### Step 1 — Open Google Apps Script

Go to [script.google.com](https://script.google.com) and click **New project**.

### Step 2 — Paste the code

Delete the placeholder `myFunction` code and paste the contents of [`Code.gs`](./Code.gs).

### Step 3 — Configure your details

At the top of the file, edit these three constants:

```javascript
const MY_EMAIL        = 'you@yourdomain.com';   // where to send the digest
const MY_NAME         = 'Your Name';             // used in the email greeting
const INTERNAL_DOMAIN = 'yourdomain.com';        // attendees on this domain = internal
```

You can also adjust:

```javascript
const LOOK_AHEAD_DAYS = 7;  // how many days ahead to scan
```

### Step 4 — Authorize

Click **Run** (▶) with the `checkForConflicts` function selected. Google will ask you to authorize access to Gmail and Calendar. Click through — this only grants access to your own account.

### Step 5 — Set up the daily trigger

Since programmatic trigger creation requires an extra permission, add it manually:

1. Click the **clock icon** (Triggers) in the left sidebar
2. Click **+ Add Trigger** (bottom right)
3. Fill in:

| Field | Value |
|---|---|
| Function to run | `checkForConflicts` |
| Deployment | Head |
| Event source | Time-driven |
| Type | Day timer |
| Time of day | 8am – 9am |

4. Click **Save** and authorize again if prompted

Done. The script will run every morning at 8am and email you if anything conflicts.

---

## Running on demand

Select `checkForConflicts` in the function dropdown and click **▶ Run** anytime to get an immediate check. Results appear in **Executions** (the play button icon on the left sidebar).

---

## How conflicts are detected

Two events conflict if:

- Both are on your calendar with status `YES`, `OWNER`, `MAYBE`, or `INVITED` (auto-accepted counts)
- Neither is an all-day event
- Their time windows overlap by any amount

Events you've already explicitly declined are excluded.

---

## Cost

**$0.** Google Apps Script is free. No GCP project, no billing account, no credit card required.

---

## Tech

- [Google Apps Script](https://developers.google.com/apps-script) — runtime
- [`CalendarApp`](https://developers.google.com/apps-script/reference/calendar/calendar-app) — reads your calendar
- [`GmailApp`](https://developers.google.com/apps-script/reference/gmail/gmail-app) — sends the digest email

