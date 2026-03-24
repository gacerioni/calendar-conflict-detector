// =============================================================
// CALENDAR CONFLICT DETECTOR
// gabriel.cerioni@redis.com
//
// SETUP (one-time):
//   1. Go to https://script.google.com
//   2. Create a new project → paste this entire file
//   3. Select "setup" in the function dropdown → click Run
//   4. Authorize when prompted — no GCP, no cost
//   5. You'll get a daily 8am digest of any conflicts found
//
// LOGIC:
//   - Scans ALL accepted/owned events (not just pending invites)
//   - Finds any two events that overlap in time
//   - Internal conflict (all @redis.com attendees):
//       → appends a ⚠️ note to the event description
//       → lists it in your digest as internal
//   - External conflict (any non-redis.com attendee):
//       → listed in your digest for manual review / decline
// =============================================================

const MY_EMAIL        = 'gabriel.cerioni@redis.com';
const MY_NAME         = 'Gabriel';
const INTERNAL_DOMAIN = 'redis.com';
const LOOK_AHEAD_DAYS = 7;
const NOTE_MARKER     = '⚠️ [conflict-bot]'; // prevents duplicate notes

// -------------------------------------------------------------
// MAIN
// -------------------------------------------------------------
function checkForConflicts() {
  const now     = new Date();
  const horizon = new Date();
  horizon.setDate(horizon.getDate() + LOOK_AHEAD_DAYS);

  const calendar  = CalendarApp.getDefaultCalendar();
  const tz        = calendar.getTimeZone();
  const allEvents = calendar.getEvents(now, horizon);

  // Candidates = accepted or owned, non-all-day events
  const candidates = allEvents.filter(e => {
    if (e.isAllDayEvent()) return false;
    const s = e.getMyStatus();
    return s !== CalendarApp.GuestStatus.NO; // include YES, OWNER, INVITED, MAYBE
  });

  const conflicts = detectOverlaps(candidates);
  Logger.log(`Conflicts found: ${conflicts.length}`);

  if (conflicts.length === 0) {
    Logger.log('Clean calendar — no email sent.');
    return;
  }

  const internal = [];
  const external = [];

  conflicts.forEach(({ a, b }) => {
    if (isInternal(a) && isInternal(b)) {
      internal.push({ a, b });
      annotateEvent(a, b, tz);
      annotateEvent(b, a, tz);
    } else {
      external.push({ a, b });
    }
  });

  sendDigest(internal, external, tz);
}

// -------------------------------------------------------------
// OVERLAP DETECTION — pairwise check across all candidates
// -------------------------------------------------------------
function detectOverlaps(events) {
  const conflicts = [];
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i], b = events[j];
      if (a.getStartTime() < b.getEndTime() && a.getEndTime() > b.getStartTime()) {
        conflicts.push({ a, b });
      }
    }
  }
  return conflicts;
}

// -------------------------------------------------------------
// INTERNAL CHECK — true if every attendee is @redis.com
// -------------------------------------------------------------
function isInternal(event) {
  const creator = (event.getCreators()[0] || '').toLowerCase();
  if (!creator.endsWith('@' + INTERNAL_DOMAIN)) return false;
  return event.getGuestList().every(
    g => g.getEmail().toLowerCase().endsWith('@' + INTERNAL_DOMAIN)
  );
}

// -------------------------------------------------------------
// ANNOTATE — appends a conflict note to the event description
// Skips if a note was already added to avoid duplicates
// -------------------------------------------------------------
function annotateEvent(event, conflictWith, tz) {
  try {
    const desc = event.getDescription() || '';
    if (desc.includes(NOTE_MARKER)) return; // already noted
    const note =
      `\n\n${NOTE_MARKER} Possible conflict with "${conflictWith.getTitle()}" ` +
      `(${fmt(conflictWith.getStartTime(), tz)}). Please review.`;
    event.setDescription(desc + note);
    Logger.log(`Note added to: "${event.getTitle()}"`);
  } catch (e) {
    Logger.log(`Could not annotate "${event.getTitle()}": ${e.message}`);
  }
}

// -------------------------------------------------------------
// DIGEST EMAIL — sent to you only
// -------------------------------------------------------------
function sendDigest(internal, external, tz) {
  const formatPair = ({ a, b }, i, tag) =>
    `${i + 1}. [${tag}] "${a.getTitle()}" (${fmt(a.getStartTime(), tz)})\n` +
    `         ↔ "${b.getTitle()}" (${fmt(b.getStartTime(), tz)})\n`;

  const internalLines = internal.map((p, i) => formatPair(p, i, 'INTERNAL — note added'));
  const externalLines = external.map((p, i) => formatPair(p, i, 'EXTERNAL — needs your action'));

  const total   = internal.length + external.length;
  const subject = `⚠️ ${total} calendar conflict(s) detected`;
  const body =
    `Hi ${MY_NAME},\n\n` +
    `Found ${total} scheduling conflict(s) in the next ${LOOK_AHEAD_DAYS} days.\n\n` +
    (internal.length ? `── INTERNAL (redis.com) — conflict note added to each event ──\n${internalLines.join('\n')}\n` : '') +
    (external.length ? `── EXTERNAL — manual review needed ──\n${externalLines.join('\n')}\n` : '') +
    `\n— Your calendar bot`;

  GmailApp.sendEmail(MY_EMAIL, subject, body);
  Logger.log(`Digest sent — ${internal.length} internal, ${external.length} external.`);
}

// -------------------------------------------------------------
// HELPER
// -------------------------------------------------------------
function fmt(date, tz) {
  return Utilities.formatDate(date, tz, "EEE MMM d, h:mm a z");
}

// -------------------------------------------------------------
// SETUP — run once to install a daily 8am trigger
// -------------------------------------------------------------
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkForConflicts')
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .create();
  Logger.log('✅ Daily 8am trigger installed.');
  checkForConflicts();
}

