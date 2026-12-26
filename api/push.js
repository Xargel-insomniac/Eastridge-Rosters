// Sends a phone notification to every device that turned notifications on in the app.
// Only the coordinator can call it: the caller's Firebase ID token is checked by Firestore itself
// (reading admins/{uid} with that token only works for a coordinator).
// Needs one Vercel environment variable: VAPID_PRIVATE_KEY (the private half of the key pair whose
// public half is VAPID_PUBLIC below and in index.html). No npm packages: Node's crypto does it all.
const crypto = require("crypto");

const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY || "BCIGcIeYCWVTwPN9ZqPfk7IPG9r9U7f5OyY1gICp0WlRt4zTGlTLq1d-pWix1djS1e6jdOrcOML3dTNItpZKj9M";
const PROJECT = process.env.FIREBASE_PROJECT || "eastridge-primecare-rosters";
const FS = (process.env.FIRESTORE_BASE || "https://firestore.googleapis.com") + `/v1/projects/${PROJECT}/databases/(default)/documents`;

const PUSH_HOST = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;
const b64u = buf => Buffer.from(buf).toString("base64url");
const unb64u = s => Buffer.from(s, "base64url");

function vapidJwt(endpoint, privateKey) {
  const pub = unb64u(VAPID_PUBLIC);
  const key = crypto.createPrivateKey({ key: { kty: "EC", crv: "P-256", d: privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) }, format: "jwk" });
  const head = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const body = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://eastridgerosters.vercel.app" }));
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body), { key, dsaEncoding: "ieee-p1363" });
  return head + "." + body + "." + b64u(sig);
}

// RFC 8291 message encryption (aes128gcm), so the text travels encrypted end to end.
function encrypt(payload, p256dh, auth) {
  const uaPublic = unb64u(p256dh), ecdh = crypto.createECDH("prime256v1"), asPublic = ecdh.generateKeys();
  const shared = ecdh.computeSecret(uaPublic), salt = crypto.randomBytes(16);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", shared, unb64u(auth), Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]), 32));
  const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const c = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, asPublic, ct]);
}

async function send(sub, payload, privateKey, ttl = 86400) {
  const res = await fetch(sub.endpoint, { method: "POST", body: encrypt(payload, sub.p256dh, sub.auth),
    headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(ttl), Urgency: "high",
      Authorization: `vapid t=${vapidJwt(sub.endpoint, privateKey)}, k=${VAPID_PUBLIC}` } });
  return res.status;
}

const str = v => (v && v.stringValue) || "";

// Every device that turned notifications on.
async function devices(auth) {
  let subs = [], page = "";
  do { // shortcut: reads every subscription each time; fine for a few hundred devices
    const r = await fetch(`${FS}/pushsubs?pageSize=300${page ? "&pageToken=" + encodeURIComponent(page) : ""}`, { headers: auth });
    if (!r.ok) throw new Error("Couldn't read the device list (" + r.status + ")");
    const j = await r.json();
    subs.push(...(j.documents || []).map(d => ({ name: d.name, uid: str(d.fields.uid), at: Number((d.fields.at && (d.fields.at.integerValue || d.fields.at.doubleValue)) || 0), endpoint: str(d.fields.endpoint), p256dh: str(d.fields.p256dh), auth: str(d.fields.auth) })));
    page = j.nextPageToken || "";
  } while (page);
  return subs;
}

async function deliver(subs, payloadFor, auth, privateKey, ttl) {
  let sent = 0, gone = 0, failed = 0;
  await Promise.all(subs.map(async s => {
    try {
      if (!PUSH_HOST.test(s.endpoint)) throw new Error("not a push service"); // never post to other sites
      const st = await send(s, payloadFor(s), privateKey, ttl);
      if (st >= 200 && st < 300) sent++;
      else if (st === 404 || st === 410) { gone++; await fetch(`${FS.split("/v1/")[0]}/v1/${s.name}`, { method: "DELETE", headers: auth }); } // phone unsubscribed
      else failed++;
    } catch (e) { failed++; }
  }));
  return { sent, gone, failed, devices: subs.length };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!privateKey) return res.status(500).json({ error: "VAPID_PRIVATE_KEY is not set on Vercel" });
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  let uid = "";
  try { uid = JSON.parse(unb64u(token.split(".")[1]).toString()).user_id || ""; } catch (e) {}
  if (!uid || !/^[\w-]{1,128}$/.test(uid)) return res.status(401).json({ error: "Sign in again" });
  const auth = { Authorization: "Bearer " + token };
  // Firestore verifies the token's signature; a forged or edited token fails here.
  const admin = await fetch(`${FS}/admins/${uid}`, { headers: auth });
  if (!admin.ok) return res.status(403).json({ error: "Only the coordinator can send notifications" });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const title = String(body.title || "").trim().slice(0, 80), text = String(body.body || "").trim().slice(0, 300);
  if (!title || !text) return res.status(400).json({ error: "Write a title and a message" });
  const payload = JSON.stringify({ title, body: text, url: "/", tag: "msa-" + Date.now() });

  let subs;
  try { subs = await devices(auth); } catch (e) { return res.status(502).json({ error: e.message }); }
  res.status(200).json(await deliver(subs, () => payload, auth, privateKey));
};
Object.assign(module.exports, { FS, str, devices, deliver }); // used by api/remind.js
module.exports.encrypt = encrypt;
module.exports.vapidJwt = vapidJwt;
