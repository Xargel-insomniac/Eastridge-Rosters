// Checks api/push.js without the network: encryption decrypts per RFC 8291, the VAPID signature verifies,
// only a coordinator token gets through, and dead subscriptions are deleted. Run: node tests/push.test.mjs
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const vapid = crypto.createECDH("prime256v1"); vapid.generateKeys();
process.env.VAPID_PRIVATE_KEY = vapid.getPrivateKey("base64url"); process.env.VAPID_PUBLIC_KEY = vapid.getPublicKey("base64url");
const push = require("../api/push.js");

// A pretend phone: its own key pair and auth secret, and the matching decryption.
const ua = crypto.createECDH("prime256v1"); const uaPub = ua.generateKeys(); const authSecret = crypto.randomBytes(16);
function decrypt(buf) {
  const salt = buf.subarray(0, 16), idlen = buf[20], asPub = buf.subarray(21, 21 + idlen), ct = buf.subarray(21 + idlen);
  const shared = ua.computeSecret(asPub);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", shared, authSecret, Buffer.concat([Buffer.from("WebPush: info\0"), uaPub, asPub]), 32));
  const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const d = crypto.createDecipheriv("aes-128-gcm", cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16));
  const out = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  assert.equal(out[out.length - 1], 2, "last-record padding delimiter");
  return out.subarray(0, -1).toString();
}

// 1. encryption round trip
assert.equal(decrypt(push.encrypt("hello ✓", uaPub.toString("base64url"), authSecret.toString("base64url"))), "hello ✓");

// 2. handler, with fetch mocked
const token = u => "x." + Buffer.from(JSON.stringify({ user_id: u })).toString("base64url") + ".sig";
const sub = (id, endpoint) => ({ name: `projects/p/databases/(default)/documents/pushsubs/${id}`, fields: { endpoint: { stringValue: endpoint }, p256dh: { stringValue: uaPub.toString("base64url") }, auth: { stringValue: authSecret.toString("base64url") } } });
let calls = [];
globalThis.fetch = async (url, opt = {}) => {
  calls.push({ url, opt });
  if (url.includes("/admins/")) return { ok: url.endsWith("/admins/boss"), status: url.endsWith("/admins/boss") ? 200 : 403 };
  if (url.includes("/pushsubs?")) return { ok: true, json: async () => ({ documents: [sub("a_1", "https://fcm.googleapis.com/fcm/send/aaa"), sub("b_2", "https://web.push.apple.com/gone"), sub("c_3", "https://evil.example.com/x")] }) };
  if (opt.method === "DELETE") return { ok: true, status: 200 };
  if (url.startsWith("https://fcm.googleapis.com/")) {
    const [, jwt] = opt.headers.Authorization.match(/t=([^,]+)/), [h, b, s] = jwt.split(".");
    const pub = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: vapid.getPublicKey().subarray(1, 33).toString("base64url"), y: vapid.getPublicKey().subarray(33).toString("base64url") }, format: "jwk" });
    assert.ok(crypto.verify("sha256", Buffer.from(h + "." + b), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")), "VAPID signature");
    assert.equal(JSON.parse(Buffer.from(b, "base64url")).aud, "https://fcm.googleapis.com");
    assert.equal(JSON.parse(decrypt(opt.body)).title, "ER short tonight");
    return { status: 201 };
  }
  if (url.startsWith("https://web.push.apple.com/")) return { status: 410 };
  throw new Error("unexpected fetch " + url);
};
const run = async (headers, body, method = "POST") => { let out; await push({ method, headers, body }, { status(c) { return { json(j) { out = { c, j }; } }; } }); return out; };
assert.equal((await run({ authorization: "Bearer " + token("doc1") }, { title: "t", body: "b" })).c, 403, "non-coordinator refused");
assert.equal((await run({}, {})).c, 401, "no token refused");
assert.equal((await run({ authorization: "Bearer " + token("boss") }, { title: "", body: "b" })).c, 400, "empty title refused");
calls = [];
const ok = await run({ authorization: "Bearer " + token("boss") }, JSON.stringify({ title: "ER short tonight", body: "Call the MSA" }));
assert.equal(ok.c, 200);
assert.deepEqual(ok.j, { sent: 1, gone: 1, failed: 1, devices: 3 });
assert.ok(calls.some(c => c.opt.method === "DELETE" && c.url.endsWith("/pushsubs/b_2")), "dead subscription deleted");
assert.ok(!calls.some(c => c.url.includes("evil.example.com")), "never posts to a non-push host");
console.log("push tests passed");
