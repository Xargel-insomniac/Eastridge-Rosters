// Reminds each doctor before a duty: Morning at 8 pm the evening before, Evening and Night 6 hours before.
// Vercel runs it once a day per shift (see "crons" in vercel.json); on the free plan a timer goes off somewhere within its hour.
// Needs these Vercel environment variables: VAPID_PRIVATE_KEY (as api/push.js), CRON_SECRET (any long random text; Vercel
// sends it with every run) and FIREBASE_SERVICE_ACCOUNT (the whole JSON key file: nobody is signed in when a timer runs).
const crypto = require("crypto");
const { FS, str, devices, deliver } = require("./push.js");

const SHIFTS = { // same hours as SHIFTS in index.html
  M: { name: "Morning", start: 8, at: "8 am", time: "08:00 – 14:00" },
  E: { name: "Evening", start: 14, at: "2 pm", time: "14:00 – 20:00" },
  N: { name: "Night", start: 20, at: "8 pm", time: "20:00 – 08:00" },
};
const HOUR = 3600e3, day = t => new Date(t).toISOString().slice(0, 10);

// The next time this shift starts, in Pakistan time (UTC+5, no daylight saving).
function nextDuty(code, now) {
  const local = now + 5 * HOUR, today = day(local), start = Date.parse(today + "T00:00:00Z") + SHIFTS[code].start * HOUR;
  return start > local ? { date: today, word: "today", inMs: start - local } : { date: day(local + 24 * HOUR), word: "tomorrow", inMs: start + 24 * HOUR - local };
}

async function accessToken(account) {
  const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), iat = Math.floor(Date.now() / 1000), aud = "https://oauth2.googleapis.com/token";
  const head = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({ iss: account.client_email, scope: "https://www.googleapis.com/auth/datastore", aud, iat, exp: iat + 600 });
  const assertion = head + "." + crypto.sign("RSA-SHA256", Buffer.from(head), account.private_key).toString("base64url");
  const r = await fetch(aud, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  if (!r.ok) throw new Error("Google refused the service account key (" + r.status + ")");
  return (await r.json()).access_token;
}

async function readDocs(paths, auth) { // { "doctors/abc": fields }
  const out = {}, root = FS.slice(FS.indexOf("/v1/") + 4);
  for (let i = 0; i < paths.length; i += 300) {
    const r = await fetch(FS + ":batchGet", { method: "POST", headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ documents: paths.slice(i, i + 300).map(p => root + "/" + p), mask: { fieldPaths: ["shifts", "away", "approved", "dept"] } }) });
    if (!r.ok) throw new Error("Couldn't read the rosters (" + r.status + ")");
    for (const x of await r.json()) if (x.found) out[x.found.name.slice(root.length + 1)] = x.found.fields || {};
  }
  return out;
}
const map = v => (v && v.mapValue && v.mapValue.fields) || {};

module.exports = async (req, res) => {
  const { CRON_SECRET, VAPID_PRIVATE_KEY, FIREBASE_SERVICE_ACCOUNT } = process.env;
  if (!CRON_SECRET || req.headers.authorization !== "Bearer " + CRON_SECRET) return res.status(401).json({ error: "Only Vercel's timer can run this" });
  const code = new URL(req.url, "http://x").searchParams.get("shift"), shift = Object.hasOwn(SHIFTS, code || "") && SHIFTS[code];
  if (!shift) return res.status(400).json({ error: "shift must be M, E or N" });
  if (!VAPID_PRIVATE_KEY || !FIREBASE_SERVICE_ACCOUNT) return res.status(500).json({ error: "VAPID_PRIVATE_KEY or FIREBASE_SERVICE_ACCOUNT is not set on Vercel" });
  try {
    const auth = { Authorization: "Bearer " + await accessToken(JSON.parse(FIREBASE_SERVICE_ACCOUNT)) };
    const { date, word, inMs } = nextDuty(code, Date.now()), month = date.slice(0, 7);
    const owner = {}; // a phone two doctors have used belongs to whoever used it last
    for (const s of (await devices(auth)).sort((a, b) => a.at - b.at)) if (s.uid) owner[s.endpoint] = s;
    const subs = Object.values(owner), uids = [...new Set(subs.map(s => s.uid))]; // only people with notifications on
    const docs = await readDocs(uids.flatMap(u => [`doctors/${u}`, `rosters/${month}_${u}`]), auth), due = {};
    for (const u of uids) {
      const doctor = docs["doctors/" + u], roster = docs[`rosters/${month}_${u}`];
      if (!doctor || !roster || !(doctor.approved && doctor.approved.booleanValue)) continue;
      const codes = map(roster.shifts)[date];
      if (!((codes && codes.arrayValue && codes.arrayValue.values) || []).some(v => str(v) === code)) continue;
      const station = str(map(roster.away)[date + "|" + code]) || str(doctor.dept);
      due[u] = JSON.stringify({ title: `${shift.name} duty ${word} at ${shift.at}`, body: (station ? station + ", " : "") + shift.time, url: "/", tag: `duty-${date}-${code}` });
    }
    const out = await deliver(subs.filter(s => due[s.uid]), s => due[s.uid], auth, VAPID_PRIVATE_KEY, Math.floor(inMs / 1000)); // a phone that is off still gets it until the shift starts
    res.status(200).json({ date, shift: code, doctors: Object.keys(due).length, ...out });
  } catch (e) {
    console.error(e); res.status(502).json({ error: "Reminders not sent. See the log." });
  }
};
module.exports.nextDuty = nextDuty;
