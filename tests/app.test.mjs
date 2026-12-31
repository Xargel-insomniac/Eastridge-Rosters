// App tests: runs the real page in Chromium against the Firebase emulators, with the real firestore.rules.
//   npm run test:app   (needs: npm install, and Playwright's Chromium: npx playwright install chromium)
// Leave: HOD approves sick leave that began in a closed month; cancelling or rejecting leave withdraws its cover requests.
// Swaps: the colleague agrees, then the coordinator approves and both rosters change in one step; approving two requests for the same duty at once can't give it to both.
import { createRequire } from "module"; const require = createRequire(import.meta.url); const { chromium } = require("playwright");
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import http from "http"; import fs from "fs"; import path from "path";
const ROOT = process.env.APP_ROOT || path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const types = { ".js": "text/javascript", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
http.createServer((q, r) => { const u = q.url.split("?")[0]; const f = path.join(ROOT, u === "/" ? "index.html" : u); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": types[path.extname(f)] || "text/html" }); r.end(b); }); }).listen(5199);
const cfg = `window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"127.0.0.1",projectId:"demo-eastridge",appId:"1:1:web:1"};window.FIREBASE_EMULATOR={host:"127.0.0.1",authPort:9099,firestorePort:8080};`;
const errs = [], ok = m => console.log("✓", m), bad = m => { errs.push(m); console.log("✗", m); };
const signup = async email => (await (await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "secret123", returnSecureToken: true }) })).json()).localId;
const ID = {}; for (const k of ["boss", "mahek", "sana", "bilal", "hina", "rad", "saeed", "omar", "nida"]) ID[k] = await signup(k + "@example.com");
const env = await initializeTestEnvironment({ projectId: "demo-eastridge", firestore: { host: "127.0.0.1", port: 8080, rules: fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf8") } });
const iso = (d, n) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), M = today.slice(0, 7), P = iso(M + "-01", -1).slice(0, 7), N = iso(iso(M + "-01", 32).slice(0, 7) + "-01", 0).slice(0, 7);
const lastP = iso(M + "-01", -1), t1 = iso(today, 1), n10 = N + "-10", n12 = N + "-12";
const db0 = async fn => { let v; await env.withSecurityRulesDisabled(async c => { v = await fn(c.firestore()); }); return v; };
await db0(async db => {
  await db.doc("admins/" + ID.boss).set({ role: "coordinator" });
  await db.doc("settings/contact").set({ hods: { medicine: ID.mahek, surgery: ID.saeed } });
  const D = [[ID.boss, "Dr. Sharjeel", "MSA", "", true], [ID.mahek, "Dr Mahek", "IPD-2 (Medicine) / Dialysis", "", true], [ID.sana, "Dr. Sana Malik", "ER", "medicine"], [ID.bilal, "Dr. Bilal Ahmed", "ER", "medicine"], [ID.hina, "Dr. Hina Raza", "ER", "medicine"], [ID.rad, "Dr. Rad", "Radiology", ""],
    [ID.saeed, "Dr Saeed", "OT / IPD-4 (Surgery)", "", true], [ID.omar, "Dr. Omar Khan", "ER", "medicine", false, "MO"], [ID.nida, "Dr. Nida Shah", "ER", "", false, "MO"]];
  for (const [id, name, dept, hod, off, designation] of D) await db.doc("doctors/" + id).set({ uid: id, name, dept, hod, approved: true, phone: "03001234567", policySeen: "epc-2026-12", ...(off ? { offRoster: true } : {}), ...(designation ? { designation } : {}) });
  const ros = async (m, id, shifts) => db.doc(`rosters/${m}_${id}`).set({ month: m, doctorId: id, shifts, away: {}, updatedBy: id });
  await ros(P, ID.sana, { [lastP]: ["M"] }); await ros(M, ID.sana, t1.slice(0, 7) === M ? { [t1]: ["E"] } : {}); await ros(M, ID.bilal, t1.slice(0, 7) === M ? { [t1]: ["E"] } : {});
  if (t1.slice(0, 7) !== M) { await ros(N, ID.sana, { [t1]: ["E"], [n10]: ["N"], [n12]: ["N"] }); await ros(N, ID.bilal, { [t1]: ["E"] }); } else await ros(N, ID.sana, { [n10]: ["N"], [n12]: ["N"] });
  // ER MOs: Omar had chosen Dr Mahek and is waiting for leave; Nida never chose. Both work the same shift, so Omar's leave is covered
  await ros(N, ID.omar, { [N + "-20"]: ["M"] }); await ros(N, ID.nida, { [N + "-20"]: ["M"] }); await db.doc(`rosters/${N}_${ID.nida}`).update({ locked: true }); // locked by an earlier version
  await db.doc(`rosters/${P}_${ID.sana}`).update({ locked: true });
  await db.doc("leaves/lo").set({ uid: ID.omar, name: "Dr. Omar Khan", dept: "ER", group: "medicine", hodUid: ID.mahek, type: "casual", from: N + "-20", to: N + "-20", reason: "Family", status: "pending", relief: {}, createdAt: 4 });
  // a: sick leave that began last month (closed now), waiting for the HOD
  await db.doc("leaves/la").set({ uid: ID.sana, name: "Dr. Sana Malik", dept: "ER", group: "medicine", hodUid: ID.mahek, type: "sick", from: lastP, to: t1, reason: "Fever", status: "pending", relief: {}, createdAt: 1 });
  // b, c: future leave with a duty nobody else covers
  await db.doc("leaves/lb").set({ uid: ID.sana, name: "Dr. Sana Malik", dept: "ER", group: "medicine", hodUid: ID.mahek, type: "casual", from: n10, to: n10, reason: "Wedding", status: "pending", relief: {}, createdAt: 2 });
  // swaps: Bilal has a Morning on the 15th of next month and asks colleagues to take it
  await ros(N, ID.bilal, { ...(t1.slice(0, 7) !== M ? { [t1]: ["E"] } : {}), [N + "-15"]: ["M"], [N + "-16"]: ["E"] });
  const rq = (id, to, date, shift) => db.doc("requests/" + id).set({ type: "cover", month: N, from: ID.bilal, to, by: ID.bilal, give: { date, shift }, status: "pending", createdAt: Date.now() });
  await rq("s1", ID.hina, N + "-16", "E"); await rq("s2", ID.hina, N + "-15", "M"); await rq("s3", ID.sana, N + "-15", "M");
  await db.doc("leaves/lc").set({ uid: ID.sana, name: "Dr. Sana Malik", dept: "ER", group: "medicine", hodUid: ID.mahek, type: "casual", from: n12, to: n12, reason: "Family", status: "pending", relief: {}, createdAt: 3 });
});
const browser = await chromium.launch();
async function open(email, noPush, script) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1, serviceWorkers: "block" });
  await ctx.route(/open-meteo/, rt => rt.abort()); await ctx.route(/^https:\/\/wa\.me\//, rt => rt.fulfill({ body: "ok", contentType: "text/html" }));
  await ctx.route("**/firebase-config.js", rt => rt.fulfill({ body: cfg, contentType: "text/javascript" }));
  await ctx.addInitScript(() => { try { sessionStorage.setItem("welcomed", "1"); localStorage.setItem("install-dismissed", "1"); localStorage.setItem("policy-seen", "epc-2026-12"); } catch (_) {} });
  // pretend this device already allowed notifications (the app is locked until it has)
  if (!noPush) await ctx.addInitScript(() => { try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/test", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "k", auth: "a" } }; } }; navigator.serviceWorker.getRegistration = async () => ({ pushManager: { getSubscription: async () => sub } }); } catch (_) {} });
  if (script) await ctx.addInitScript(script);
  const p = await ctx.newPage(); p.on("pageerror", e => bad(email + " page error: " + e.message)); p.on("dialog", d => d.accept());
  await p.goto("http://127.0.0.1:5199/"); await p.addStyleTag({ content: ".firebase-emulator-warning { pointer-events: none; }" }); // the emulator's banner covers buttons on phones
  await p.fill("#au-email", email); await p.fill("#au-pw", "secret123"); await p.click("#au-submit"); await p.waitForSelector("#tab-leave", { timeout: 20000 }); await p.waitForTimeout(1500);
  if (await p.isVisible('#popup [data-act="popup-later"].btn, #popup button[data-act="popup-later"]')) await p.click('#popup button[data-act="popup-later"]'); // "you have a request" pop-up
  if (noPush) return p;
  await p.click("#tab-leave"); await p.waitForTimeout(2500);
  return p;
}
const get = path => db0(async db => (await db.doc(path).get()).data());
const until = async (fn, ms = 8000) => { for (let t = 0; t < ms; t += 300) { const v = await fn(); if (v) return v; await new Promise(r => setTimeout(r, 300)); } return null; };
const mahek = await open("mahek@example.com"), sana = await open("sana@example.com"), boss = await open("boss@example.com");

// ER MOs are all under Dr Saeed: the coordinator's app corrects saved ones and moves their waiting leave; other ER doctors keep their HOD
{ const pic = async (p, n) => { if (process.env.SHOTS) { await p.addStyleTag({ content: ".firebase-emulator-warning, #toast, .toast { display: none !important; }" }); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(700); await p.screenshot({ path: process.env.SHOTS + "/" + n + ".png" }); } };
  const fixed = await until(async () => { const l = await get("leaves/lo"); return l.hodUid === ID.saeed && l.group === "surgery" && (await get("doctors/" + ID.omar)).hod === "surgery" && (await get("doctors/" + ID.nida)).hod === "surgery"; });
  if (fixed && (await get("doctors/" + ID.sana)).hod === "medicine" && (await get("leaves/lb")).hodUid === ID.mahek) ok("ER MOs and their waiting leave move to Dr Saeed; other ER doctors keep their HOD"); else bad("ER MO HOD: " + JSON.stringify(await get("leaves/lo")));
  const nida = await open("nida@example.com"); await nida.click("#lv-open"); if (/Dr Saeed/.test(await nida.textContent("#lv-form"))) ok("an ER MO's leave form goes to Dr Saeed, without being asked to choose"); else bad("Nida's leave form doesn't name Dr Saeed");
  await nida.evaluate(() => document.querySelector("#lv-form").scrollIntoView()); await pic(nida, "mo-form");
  await nida.fill('[data-bind="lv.reason"]', "Family"); await nida.fill("#lv-from", N + "-25"); await nida.fill("#lv-to", N + "-25"); await nida.evaluate(() => { actions["lv-submit"](); });
  if (await until(async () => db0(async db => (await db.collection("leaves").where("uid", "==", ID.nida).get()).docs.some(d => d.data().hodUid === ID.saeed && d.data().group === "surgery")))) ok("a new leave request from an ER MO reaches Dr Saeed"); else bad("Nida's leave didn't reach Dr Saeed");
  // every doctor can upload their own roster, even one an earlier version had locked; finished months stay closed
  if (await until(async () => (await get(`rosters/${N}_${ID.nida}`)).locked === false) && (await get(`rosters/${P}_${ID.sana}`)).locked === true) ok("the coordinator's app unlocks this month's and later rosters, not finished ones"); else bad("rosters not unlocked");
  await nida.evaluate(() => { state.waPrompt = null; actions.tab({ dataset: { tab: "mine" } }); }); await nida.evaluate(m => { actions["goto-month"]({ dataset: { month: m } }); }, N); await nida.waitForTimeout(800); await nida.waitForSelector("#file-in:not([disabled])", { timeout: 10000 }).catch(() => bad("Nida can't upload a file"));
  const [chooser] = await Promise.all([nida.waitForEvent("filechooser"), nida.click("#file-in")]); await nida.evaluate(() => { render(); }); // a live update arrives while the file is being chosen
  await chooser.setFiles({ name: "roster.csv", mimeType: "text/csv", buffer: Buffer.from(`Date,Shift\n${N}-20,M\n${N}-22,E\n`) }); await nida.click("#up-replace"); await pic(nida, "own-roster"); await nida.click("#save-roster");
  if (await until(async () => ((await get(`rosters/${N}_${ID.nida}`)).shifts[N + "-22"] || []).includes("E"))) ok("a doctor uploads their own roster from a file, over one the MSA office had set"); else bad("Nida's upload wasn't saved");
  // a month closes to doctors after its 6th; the coordinator can still change it
  { const c = await nida.evaluate(() => [["2027-01", "2027-01-06"], ["2027-01", "2027-01-07"], ["2027-02", "2027-01-31"], ["2026-12", "2027-01-01"]].map(a => ownClosedOn(...a)).join()); if (c === "false,true,false,true") ok("a month is open to doctors until its 6th, closed from the 7th"); else bad("closing day: " + c);
    const shut = +today.slice(8) > 6; await nida.evaluate(m => { actions["goto-month"]({ dataset: { month: m } }); }, M); await nida.waitForTimeout(800);
    const s = await nida.evaluate(async m => { const off = !document.querySelector("#file-in"), day = document.querySelector('.tg[data-act="toggle"]').disabled; state.drafts[draftKey(m, app.uid)] = { shifts: { [m + "-28"]: ["M"] }, base: "{}" }; const saved = await saveRosterNow(app.uid, m, [], "", false, null); return [off, day, !saved].join(); }, M);
    if (s === [shut, shut, shut].join()) ok("this month's roster is " + (shut ? "closed" : "open") + " to a doctor today, on screen and when saving"); else bad("this month for a doctor: " + s);
    await nida.evaluate(() => scrollTo(0, 0)); await pic(nida, "closed-month");
    const b = await boss.evaluate(m => { state.tab = "mine"; state.month = m; render(); const r = document.querySelector("#file-in"), ok = !!r && !r.disabled; state.tab = "leave"; render(); return ok; }, M); if (b) ok("the coordinator can still edit a closed month"); else bad("coordinator is locked out of the month"); }
  const saeed = await open("saeed@example.com"); await saeed.waitForSelector("#lva-lo:not([disabled])", { timeout: 10000 }).catch(() => bad("Dr Saeed can't approve Omar's leave"));
  await saeed.evaluate(() => document.querySelector("#lv-review").scrollIntoView()); await pic(saeed, "saeed-leave"); await saeed.click("#lva-lo").catch(() => {});
  if (await until(async () => (await get("leaves/lo")).status === "approved" && !(await get(`rosters/${N}_${ID.omar}`)).shifts[N + "-20"])) ok("Dr Saeed approves an ER MO's leave and the duty comes off the roster"); else bad("lo: " + (await get("leaves/lo")).status);
  await nida.context().close(); await saeed.context().close(); }

// a
await mahek.waitForSelector("#lva-la:not([disabled])", { timeout: 10000 }).catch(() => {});
await mahek.click("#lva-la").catch(e => bad("approve button: " + e.message));
if (await until(async () => (await get("leaves/la"))?.status === "approved")) ok("HOD approves sick leave that began in a closed month (was a permission error)"); else bad("la not approved: " + JSON.stringify(await get("leaves/la")));
{ const r = await get(`rosters/${P}_${ID.sana}`); if (r.shifts[lastP]) ok("last month's closed roster left as it was"); else bad("closed month changed"); }
{ const r = await get(`rosters/${t1.slice(0, 7)}_${ID.sana}`); if (!r.shifts[t1]) ok("tomorrow's duty taken off the roster"); else bad("tomorrow's duty still there"); }

// b: ask, then cancel
const askFor = async (lid) => { await sana.waitForSelector(`[data-act="lv-ask"][data-id="${lid}"]`, { timeout: 10000 }); await sana.click(`[data-act="lv-ask"][data-id="${lid}"]`); await sana.waitForTimeout(500);
  return until(async () => db0(async db => (await db.collection("requests").where("type", "==", "cover").get()).docs.map(d => ({ id: d.id, ...d.data() })).find(r => r.note && r.give && r.give.date === (lid === "lb" ? n10 : n12)))); };
const rb = await askFor("lb"); if (rb && rb.status === "pending") ok("Sana asks a colleague to cover her leave duty"); else bad("no cover request b");
await sana.bringToFront(); await sana.click("#lvx-lb");
if (await until(async () => (await get("requests/" + rb.id))?.status === "cancelled")) ok("cancelling the leave withdraws the cover request"); else bad("cover request still " + (await get("requests/" + rb.id))?.status);

// c: ask, HOD rejects
const rc = await askFor("lc"); if (!rc) bad("no cover request c");
await mahek.click("#lvr-lc").catch(async () => { await mahek.selectOption('select[data-bind="lvFilter"]', "pending"); await mahek.click("#lvr-lc"); });
if (await until(async () => (await get("leaves/lc"))?.status === "rejected") && await until(async () => (await get("requests/" + rc.id))?.status === "cancelled")) ok("leave not approved: the cover request is withdrawn too"); else bad("c: leave " + (await get("leaves/lc"))?.status + ", request " + (await get("requests/" + rc.id))?.status);

// d: HOD count (Radiology doctor never chooses an HOD)
await boss.click("#tab-team"); await boss.waitForTimeout(1200);
{ const t = await boss.textContent("main"); if (/doctor\(s\) haven't chosen/.test(t)) bad("Team tab still says some doctors haven't chosen: " + (t.match(/\d+ doctor\(s\) haven't chosen/) || [])[0]); else ok("Team tab: no false 'haven't chosen their HOD' count (Radiology doctor not counted)"); }
// e: Hina agrees to a hand-over: nothing moves until the coordinator approves, then both rosters change in one step
const hina = await open("hina@example.com");
await hina.waitForFunction(() => pendingForMe().some(r => r.id === "s1"), null, { timeout: 10000 }).catch(() => bad("Hina doesn't see request s1"));
await hina.evaluate(() => actions.accept({ dataset: { id: "s1" } }));
if (await until(async () => (await get("requests/s1"))?.status === "agreed") && ((await get(`rosters/${N}_${ID.bilal}`)).shifts[N + "-16"] || []).includes("E")) ok("colleague agrees: the request waits for the coordinator and the roster is unchanged");
else bad("s1 after Hina agreed: " + (await get("requests/s1"))?.status);
await boss.waitForFunction(() => awaitingMsa().some(r => r.id === "s1"), null, { timeout: 10000 }).catch(() => bad("coordinator doesn't see s1 waiting"));
await boss.evaluate(() => actions["msa-approve"]({ dataset: { id: "s1" } }));
{ const r = await until(async () => (await get("requests/s1"))?.status === "accepted" && get("requests/s1"));
  const a = await get(`rosters/${N}_${ID.bilal}`), b = await get(`rosters/${N}_${ID.hina}`);
  if (r && !(a.shifts[N + "-16"] || []).includes("E") && (b?.shifts[N + "-16"] || []).includes("E") && !a.locked && !b.locked) ok("coordinator approves: the duty moves on both rosters, which stay open to their doctors");
  else bad("s1: request " + (await get("requests/s1"))?.status + ", Bilal " + JSON.stringify(a.shifts) + ", Hina " + JSON.stringify(b && b.shifts)); }
// f: Hina and Sana both agree to take Bilal's Morning; approving both at the same moment gives it to only one
await sana.waitForFunction(() => pendingForMe().some(r => r.id === "s3"), null, { timeout: 10000 }).catch(() => bad("Sana doesn't see request s3"));
await hina.evaluate(() => actions.accept({ dataset: { id: "s2" } })); await sana.evaluate(() => actions.accept({ dataset: { id: "s3" } }));
await boss.waitForFunction(() => ["s2", "s3"].every(id => awaitingMsa().some(r => r.id === id)), null, { timeout: 10000 }).catch(() => bad("coordinator doesn't see s2 and s3 waiting"));
const boss2 = await open("boss@example.com");
await boss2.waitForFunction(() => awaitingMsa().some(r => r.id === "s3"), null, { timeout: 10000 }).catch(() => {});
const race = id => p => p.evaluate(id => { const r = awaitingMsa().find(x => x.id === id); return store.acceptRequest(r).then(x => x.error || "ok", e => "threw: " + (e.code || e.message)); }, id);
const [h, s] = await Promise.all([race("s2")(boss), race("s3")(boss2)]);
{ const a = await get(`rosters/${N}_${ID.bilal}`), b = await get(`rosters/${N}_${ID.hina}`), c = await get(`rosters/${N}_${ID.sana}`);
  const has = d => ((d && d.shifts[N + "-15"]) || []).includes("M"), holders = [has(b), has(c)].filter(Boolean).length;
  const st = [(await get("requests/s2")).status, (await get("requests/s3")).status].sort().join(",");
  if (!has(a) && holders === 1 && st === "accepted,failed") ok("approving two requests for the same duty at once: exactly one goes through, the other fails");
  else bad(`race: s2 ${h}, s3 ${s}; Bilal has it ${has(a)}, ${holders} colleague(s) have it, requests ${st}`); }
// g: after the coordinator approved, Hina can still save her own roster for that month, but nobody else's
{ const r = await hina.evaluate(m => app.db.collection("rosters").doc(m + "_" + app.uid).set({ month: m, doctorId: app.uid, shifts: {}, away: {}, updatedBy: app.uid }).then(() => "saved", e => e.code), N);
  const o = await hina.evaluate(a => app.db.collection("rosters").doc(a.m + "_" + a.id).set({ month: a.m, doctorId: a.id, shifts: {}, away: {}, updatedBy: app.uid }).then(() => "saved", e => e.code), { m: N, id: ID.sana });
  if (r === "saved" && o === "permission-denied") ok("a doctor can save their own roster after a coordinator's change, but not a colleague's"); else bad("own roster: " + r + ", a colleague's: " + o); }
// h: a doctor can continue without notifications, but is asked again every time the app is opened or signed in to
{ const p = await open("sana@example.com", true, () => { Object.defineProperty(Notification, "permission", { get: () => "default" }); Notification.requestPermission = () => new Promise(() => {}); });
  const gate = () => p.isVisible(".push-gate"), skip = async () => { await p.click("#pg-skip"); await p.waitForTimeout(400); };
  if (await gate() && await p.isVisible("#pg-on")) ok("a doctor without notifications is asked to turn them on"); else bad("notifications screen missing");
  await skip(); await p.click("#tab-leave"); await p.evaluate(() => window.dispatchEvent(new Event("focus"))); await p.waitForTimeout(500);
  if (!(await gate())) ok("they can continue without notifications, and aren't asked again while using the app"); else bad("can't continue without notifications");
  await p.evaluate(() => { actions["push-on"](); }); await p.waitForTimeout(400);
  if (await gate() && await p.isVisible("#pg-note")) ok("turning them on later brings the help back if the phone doesn't ask"); else bad("no help when turning on later");
  await skip(); await p.reload();
  if (await until(gate, 15000)) ok("asked again when the app is next opened"); else bad("not asked again on the next open");
  await skip(); await Promise.all([p.waitForNavigation().catch(() => {}), p.evaluate(() => { actions.signout(); })]);
  await p.waitForSelector("#au-email", { timeout: 15000 }); await p.fill("#au-email", "sana@example.com"); await p.fill("#au-pw", "secret123"); await p.click("#au-submit");
  if (await until(gate, 15000)) ok("asked again after signing in again"); else bad("not asked again after signing in");
  await p.context().close(); }
// i: allowing notifications opens the app at once, even if the notification service doesn't answer; the device is saved when it does
{ const p = await open("sana@example.com", true, () => {
    let perm = "default", sub = null; window.__pushUp = false; Object.defineProperty(Notification, "permission", { get: () => perm }); Notification.requestPermission = async () => (perm = "granted");
    const reg = { active: {}, pushManager: { getSubscription: async () => sub, subscribe: async () => { if (!window.__pushUp) throw new Error("push service error"); const endpoint = "https://fcm.googleapis.com/fcm/send/later"; return sub = { endpoint, toJSON: () => ({ endpoint, keys: { p256dh: "k", auth: "a" } }) }; } } };
    navigator.serviceWorker.getRegistration = async () => reg; });
  await p.click("#pg-on"); await p.waitForTimeout(800);
  if (!(await p.isVisible(".push-gate"))) ok("allowing notifications opens the app even when the notification service fails"); else bad("still locked after allowing notifications");
  await p.evaluate(() => { window.__pushUp = true; });
  if (await until(async () => db0(async db => (await db.collection("pushsubs").get()).docs.some(d => d.data().endpoint.endsWith("/later"))), 12000)) ok("the device is connected by itself on the next try"); else bad("subscription never retried"); }
// j: phones that never answer the question (apps added with Samsung's browser) are sent to Chrome
const phone = (ua, home) => `Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 ${ua} Mobile Safari/537.36" });
  Object.defineProperty(Notification, "permission", { get: () => window.__perm || "default" }); Notification.requestPermission = () => new Promise(() => {});
  const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes("standalone") ? Object.assign(new EventTarget(), { matches: ${home}, media: q }) : mm(q);`;
const chromeLink = async p => await p.isVisible("#pg-chrome") && /^intent:\/\/.*package=com\.android\.chrome;end$/.test(await p.getAttribute("#pg-chrome", "href"));
for (const [name, ua, home, now] of [["Samsung app", "SamsungBrowser/31.0 Chrome/140", true, true], ["Samsung tab", "SamsungBrowser/31.0 Chrome/140", false, false], ["Chrome app", "Chrome/145.0", true, false]]) {
  const p = await open("sana@example.com", true, phone(ua, home));
  const before = await chromeLink(p); if (!now) { await p.click("#pg-on"); await p.waitForTimeout(500); }
  if (before === now && await chromeLink(p) && await p.isVisible("#pg-skip") && (await p.isVisible("#pg-on")) === !now) ok(name + ": offered Chrome when the question never comes"); else bad(name + ": no way forward");
  await p.evaluate(() => { window.__perm = "granted"; window.dispatchEvent(new Event("focus")); }); await p.waitForTimeout(500);
  if (!(await p.isVisible(".push-gate"))) ok(name + ": opens once notifications are allowed"); else bad(name + ": still locked after allowing");
  await p.context().close(); }
const subs = await db0(async db => (await db.collection("pushsubs").get()).size);
if (subs >= 1) ok("an allowed device's subscription is saved for the coordinator to reach"); else bad("no pushsubs saved");
// i: Code Blue: a doctor reports one; a second report of the same call is flagged and can be left out of the month's totals
{ const shot = async (p, n) => { if (!process.env.SHOTS) return; const v = p.viewportSize(); await p.addStyleTag({ content: ".firebase-emulator-warning, #toast, .toast, #banner { display: none !important; }" }); await p.setViewportSize({ width: v.width, height: Math.min(1900, await p.evaluate(() => document.documentElement.scrollHeight)) }); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200); await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); await p.setViewportSize(v); };
  const go = async p => { await p.evaluate(() => { state.waPrompt = null; actions.tab({ dataset: { tab: "incident" } }); actions["ir-form"]({ dataset: { f: "cb" } }); }); await p.waitForSelector("#cb-form"); };
  const report = async (p, name, mr, time, rosc, pics) => {
    await p.click("#cb-next"); if (await p.isVisible("#cb-leader")) bad("Code Blue: an empty first step was accepted");
    await p.fill("#cb-personName", name); await p.fill("#cb-mrNo", mr); await p.fill("#cb-age", "61"); await p.selectOption("#cb-place", "ER"); await p.fill("#cb-date", lastP); await p.fill("#cb-time", time); await p.check("#cb-sex-0"); await p.check("#cb-event-0"); if (pics) await shot(p, pics + "1"); await p.click("#cb-next");
    await p.check("#cb-witnessed-0"); await p.check("#cb-rhythm-1"); await p.fill("#cb-leader", "Dr. Sana Malik"); await p.fill("#cb-arrived", "00:02"); await p.fill("#cb-cprStart", "00:01"); await p.fill("#cb-shocks", "1"); if (pics) { await p.fill("#cb-arrived", "23:50"); await p.click("#cb-next"); if (await p.isVisible("#cb-rosc-0")) bad("Code Blue: a time before the call was accepted"); await p.fill("#cb-arrived", "00:02"); } if (pics) await shot(p, pics + "2"); await p.click("#cb-next");
    await p.check(rosc ? "#cb-rosc-0" : "#cb-rosc-1"); if (rosc) { await p.fill("#cb-roscTime", "00:12"); await p.check("#cb-after-1"); }
    await p.fill("#cb-reporterDesig", "MO"); await p.check("#cb-confirm"); if (pics) await shot(p, pics + "3"); await p.click("#cb-submit"); await p.waitForSelector("#cb-list .ir-item"); };
  await sana.setViewportSize({ width: 390, height: 844 });
  await go(sana); await report(sana, "Test Patient One", "MR-1001", "23:58", true, "phone-"); await shot(sana, "phone-4-list");
  if (await sana.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad("Code Blue: the phone page is wider than the screen");
  await sana.bringToFront(); await sana.click("#cb-list .ir-item"); await sana.waitForSelector(".ir-view"); await sana.evaluate(() => Promise.all(document.querySelector(".ir-view").getAnimations().map(a => a.finished)));
  { const b = await sana.locator(".ir-view").boundingBox(); if (b.x === 0 && Math.round(b.width) === 390 && Math.round(b.y + b.height) === 844) ok("a report opens across the full width of the phone"); else bad("report pop-up on a phone: " + JSON.stringify(b)); }
  if (process.env.SHOTS) await sana.screenshot({ path: process.env.SHOTS + "/phone-5-open.png" }); await sana.click("#cb-close");
  await go(hina); await report(hina, "Test Patient One", "mr 1001", "23:55", true); await report(hina, "Test Patient Two", "MR-2002", "00:00", false).catch(e => bad("second report: " + e.message));
  await go(boss); await boss.selectOption("#cb-month", P); await boss.waitForFunction(() => document.querySelectorAll("#cb-list .ir-item").length === 3, null, { timeout: 10000 });
  const tiles = () => boss.$$eval("#cb-totals .tile b", b => b.map(x => x.textContent).join(" "));
  if (await tiles() === "3 2 66.7%" && await boss.locator(".cb-twin").count() === 2) ok("coordinator sees 3 Code Blue reports, two flagged as maybe the same call"); else bad("Code Blue totals: " + await tiles() + ", flagged " + await boss.locator(".cb-twin").count());
  await boss.locator(".ir-item:has(.cb-twin)").first().click(); await boss.waitForSelector("#cb-status"); if (!/4 min after the call|7 min after the call/.test(await boss.textContent(".ir-view"))) bad("Code Blue: time past midnight is wrong"); await shot(boss, "desk-2-open"); await boss.selectOption("#cb-status", "void"); await boss.click("#cb-save"); await boss.waitForSelector("#cb-status", { state: "detached" });
  if (await until(async () => await tiles() === "2 1 50%")) ok("the duplicate is left out of the month's totals"); else bad("after leaving out the duplicate: " + await tiles());
  await boss.evaluate(() => scrollTo(0, 0)); await shot(boss, "desk-1");
  const [d] = await Promise.all([boss.waitForEvent("download"), boss.click("#cb-excel")]); if (process.env.SHOTS) await d.saveAs(process.env.SHOTS + "/cb.xlsx"); ok("Code Blue Excel downloads: " + d.suggestedFilename());
  await boss.click('.ir-item'); const [pr] = await Promise.all([boss.context().waitForEvent("page"), boss.click("#cb-print")]); await pr.waitForTimeout(600); if (process.env.SHOTS) console.log("print logo:", await pr.evaluate(() => { const i = document.images[0]; return i.src + " " + i.complete + " " + i.naturalWidth; })); if (/CODE BLUE REPORT/.test(await pr.textContent("body"))) ok("Code Blue report prints"); else bad("Code Blue print"); if (process.env.SHOTS) await pr.screenshot({ path: process.env.SHOTS + "/print.png" }); await pr.close(); await boss.click("#cb-close");
  await boss.click("#irf-ir"); await boss.waitForSelector("#ir-form"); if (await boss.evaluate(() => { let h = ""; const o = window.open; window.open = () => ({ document: { write: x => { h = x; }, close() {} } }); printIncident({ ref: "IR-1", status: "new", details: "Fell", jci: [] }); window.open = o; return /INCIDENT REPORT FORM/.test(h) && /Fell/.test(h) && /Evidence attached/.test(h) && /EPC-RWP-QA-F-02/.test(h); })) ok("incident form still opens and prints"); else bad("incident print changed"); }
{ const q = hina, v = q.viewportSize(); await q.setViewportSize({ width: 390, height: 844 }); // Month on a phone is a calendar: tap a day to see its shifts
  await q.evaluate(() => { state.tab = "board"; state.boardView = "month"; state.moreOpen = false; render(); }); const day = await q.evaluate(() => state.month + "-15"); await q.click(`.whole .wd[data-date="${day}"]`);
  const r = await q.evaluate(d => ({ days: document.querySelectorAll(".whole .wd:not(.out)").length, want: datesOf(state.month).length, on: document.querySelector(".whole .wd.on").dataset.date === d, shifts: document.querySelectorAll(".whole .wsh").length, board: !!document.querySelector(".board"), wide: document.documentElement.scrollWidth > innerWidth }), day);
  if (r.days === r.want && r.on && r.shifts === 3 && !r.board && !r.wide) ok("month view on a phone is a calendar that opens the day you tap"); else bad("phone month calendar: " + JSON.stringify(r));
  await q.setViewportSize({ width: 1280, height: 860 }); if (await until(async () => !!await q.$(".board .brow"))) ok("month view on a computer is still the full table"); else bad("month table missing on a computer"); await q.setViewportSize(v); }
{ const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), p = await c.newPage(); // loading screen: photo lights up, a tap skips it, and it doesn't come back this session
  await p.goto(hina.url().split("#")[0]); const lit = await p.waitForSelector("#welcome.lit", { timeout: 6000 }).then(() => true, () => false), quote = (await p.textContent("#wl-q")).length > 5;
  await p.click("#welcome"); const gone = await p.waitForSelector("#welcome", { state: "hidden", timeout: 3000 }).then(() => true, () => false); await p.reload(); await p.waitForTimeout(400); const back = await p.isVisible("#welcome");
  if (lit && quote && gone && !back) ok("loading screen lights up, a tap skips it, and it shows once per visit"); else bad("loading screen: " + JSON.stringify({ lit, quote, gone, back })); await c.close(); }
console.log(errs.length ? errs.length + " FAILED" : "all passed"); await browser.close(); process.exit(errs.length ? 1 : 0);
