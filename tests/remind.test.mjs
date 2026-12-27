// Checks api/remind.js against the Firestore emulator; Google's sign-in and the phones are pretended. Run: npm run test:remind
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const vapid = crypto.createECDH("prime256v1"); vapid.generateKeys();
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
Object.assign(process.env, { VAPID_PRIVATE_KEY: vapid.getPrivateKey("base64url"), VAPID_PUBLIC_KEY: vapid.getPublicKey("base64url"), CRON_SECRET: "s3cret",
  FIREBASE_PROJECT: "demo-eastridge", FIRESTORE_BASE: "http://127.0.0.1:8080",
  FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: "robot@example.com", private_key: rsa.privateKey.export({ type: "pkcs8", format: "pem" }) }) });
const APP = process.env.APP_ROOT || new URL("..", import.meta.url).pathname;
const push = require(APP + "/api/push.js"), remind = require(APP + "/api/remind.js");

// 1. which day a shift belongs to, in Pakistan time
const at = s => Date.parse(s + "+05:00");
assert.deepEqual(remind.nextDuty("M", at("2026-12-31T02:30:00")), { date: "2026-12-31", word: "today", inMs: 5.5 * 3600e3 });
assert.deepEqual(remind.nextDuty("E", at("2027-01-01T08:59:00")), { date: "2027-01-01", word: "today", inMs: 5 * 3600e3 + 60e3 });
assert.deepEqual(remind.nextDuty("N", at("2026-12-31T14:00:00")), { date: "2026-12-31", word: "today", inMs: 6 * 3600e3 });
assert.deepEqual(remind.nextDuty("M", at("2026-12-31T20:59:00")), { date: "2027-01-01", word: "tomorrow", inMs: 11 * 3600e3 + 60e3 });
// the timers in vercel.json, in Pakistan time: 8 pm for Morning, 6 hours before Evening and Night, once a day (all the free plan allows)
for (const c of JSON.parse(fs.readFileSync(APP + "/vercel.json", "utf8")).crons) {
  const [, h] = c.schedule.match(/^0 (\d+) \* \* \*$/), code = c.path.slice(-1);
  assert.equal((Number(h) + 5) % 24, { M: 20, E: 8, N: 14 }[code], c.path);
}

// 2. who gets a reminder
const real = globalThis.fetch, base = "http://127.0.0.1:8080/v1/projects/demo-eastridge/databases/(default)/documents/", owner = { Authorization: "Bearer owner" };
const val = v => typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : { mapValue: { fields: fields(v) } };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
const put = async (path, o) => { const r = await real(base + path, { method: "PATCH", headers: { ...owner, "Content-Type": "application/json" }, body: JSON.stringify({ fields: fields(o) }) }); assert.ok(r.ok, path + " " + r.status); };
await real("http://127.0.0.1:8080/emulator/v1/projects/demo-eastridge/databases/(default)/documents", { method: "DELETE" });
const phones = {}, FCM = "https://fcm.googleapis.com/fcm/send/";
const phone = async (uid, name, when = 1) => { const ua = phones[name] ||= Object.assign(crypto.createECDH("prime256v1"), { secret: crypto.randomBytes(16) }); const pub = ua.pub ||= ua.generateKeys();
  await put(`pushsubs/${uid}_${name}`, { uid, endpoint: FCM + name, p256dh: pub.toString("base64url"), auth: ua.secret.toString("base64url"), at: when }); };
const D = "2027-01-01", person = async (uid, approved, shifts, away = {}) => { await put("doctors/" + uid, { uid, approved, dept: "ER" }); if (shifts) await put("rosters/2027-01_" + uid, { shifts, away }); };
await person("sana", true, { [D]: ["E", "N"], "2027-01-02": ["M"] }); await phone("sana", "sana1"); await phone("sana", "sana2");
await person("bilal", true, { [D]: ["E"] }, { [D + "|E"]: "ICU" }); await phone("bilal", "bilal1");
await person("hina", true, { [D]: ["M"] }); await phone("hina", "hina1");           // another shift
await person("omar", true, null); await phone("omar", "omar1");                       // no roster
await person("left", false, { [D]: ["E"] }); await phone("left", "left1");           // no longer approved
await person("nophone", true, { [D]: ["E"] });                                        // notifications off
await person("old", true, { [D]: ["E"] }); await phone("old", "shared", 1); await phone("hina", "shared", 2); // hina used this phone last
await person("gone", true, { [D]: ["E"] }); await phone("gone", "dead1");

function read(name, buf) { const ua = phones[name], salt = buf.subarray(0, 16), as = buf.subarray(21, 86), ct = buf.subarray(86), k = (s, ikm, i, n) => Buffer.from(crypto.hkdfSync("sha256", ikm, s, i, n));
  const ikm = k(ua.secret, ua.computeSecret(as), Buffer.concat([Buffer.from("WebPush: info\0"), ua.pub, as]), 32);
  const d = crypto.createDecipheriv("aes-128-gcm", k(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16), k(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12)); d.setAuthTag(ct.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]).subarray(0, -1).toString()); }
let got = {}, googleOk = true, ttl = "20400"; // 8:20 am to 2 pm
globalThis.fetch = async (url, opt = {}) => {
  if (url === "https://oauth2.googleapis.com/token") {
    const [h, b, s] = opt.body.get("assertion").split("."), claim = JSON.parse(Buffer.from(b, "base64url"));
    assert.ok(crypto.verify("RSA-SHA256", Buffer.from(h + "." + b), rsa.publicKey, Buffer.from(s, "base64url"))); assert.equal(claim.iss, "robot@example.com"); assert.equal(claim.aud, url);
    return { ok: googleOk, status: googleOk ? 200 : 400, json: async () => ({ access_token: "owner" }) };
  }
  if (url.startsWith(FCM)) { const n = url.slice(FCM.length); if (n === "dead1") return { status: 410 }; assert.equal(opt.headers.TTL, ttl); got[n] = read(n, opt.body); return { status: 201 }; }
  assert.ok(url.startsWith("http://127.0.0.1:8080/"), "unexpected fetch " + url); return real(url, opt);
};
const run = async (url, authorization = "Bearer s3cret") => { got = {}; let out; await remind({ url, headers: { authorization } }, { status: c => ({ json: j => { out = { c, j }; } }) }); return out; };
const realNow = Date.now, clock = s => { Date.now = () => at(s); };
assert.equal((await run("/api/remind?shift=E", "Bearer nope")).c, 401);
delete process.env.CRON_SECRET; assert.equal((await run("/api/remind?shift=E", "Bearer undefined")).c, 401, "closed until the secret is set"); process.env.CRON_SECRET = "s3cret";
assert.equal((await run("/api/remind?shift=X")).c, 400); assert.equal((await run("/api/remind?shift=toString")).c, 400);

await phone("gone", "dead1"); clock(D + "T08:20:00");
let r = await run("/api/remind?shift=E");
assert.deepEqual(r, { c: 200, j: { date: D, shift: "E", doctors: 3, sent: 3, gone: 1, failed: 0, devices: 4 } });
assert.deepEqual(Object.keys(got).sort(), ["bilal1", "sana1", "sana2"]);
assert.deepEqual(got.sana1, { title: "Evening duty today at 2 pm", body: "ER, 14:00 – 20:00", url: "/", tag: "duty-2027-01-01-E" });
assert.equal(got.bilal1.body, "ICU, 14:00 – 20:00", "station away from home");
assert.equal((await real(base + "pushsubs/gone_dead1", { headers: owner })).status, 404, "dead phone removed");
clock(D + "T20:30:00"); ttl = "41400"; await run("/api/remind?shift=M"); assert.deepEqual(Object.keys(got).sort(), ["sana1", "sana2"]); assert.equal(got.sana1.title, "Morning duty tomorrow at 8 am");
googleOk = false; const log = console.error; console.error = () => {}; r = await run("/api/remind?shift=M"); console.error = log;
assert.equal(r.c, 502); assert.ok(!JSON.stringify(r.j).includes("PRIVATE")); assert.deepEqual(got, {});
Date.now = realNow; console.log("reminder tests passed"); process.exit(0);
