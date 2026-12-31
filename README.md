<p align="center"><img src="assets/eastridge-logo.png" alt="Eastridge Primecare, a project of FFH" width="320"></p>

# Eastridge Primecare Duty Roster

![Eastridge Primecare hospital building](assets/hospital.webp)

**Live site: <https://eastridgerosters.vercel.app>**

A website where doctors at Eastridge Primecare upload their monthly duty rosters, swap or hand over duties with colleagues, and see which shifts are uncovered. Everything is saved in a free Firebase database, and the site itself is hosted free on Vercel.

## Shifts

| Shift   | Time                    |
|---------|-------------------------|
| Morning | 08:00 – 14:00           |
| Evening | 14:00 – 20:00           |
| Night   | 20:00 – 08:00 next day  |

## What it does

- **Accounts:** doctors create an account with email and password (Google sign-in optional) and add their name, department and phone. A **coordinator approves** each account before they can see or change anything.
- **On duty now:** the home page opens with who's on the current shift and the next one, for every department (doctors also see the next shift for their own department, listed first), with WhatsApp and call buttons. It follows Pakistan time and switches over by itself at 08:00, 14:00 and 20:00 (after midnight it correctly shows the previous night's team).
- **Phone app:** the site can be installed to the home screen as *Eastridge Roster* (Android: **Install** button on the site or Chrome menu → *Install app*; iPhone: Safari → Share → *Add to Home Screen*). It opens full-screen, starts instantly, and shows the last-loaded roster without internet; saving waits until the connection is back.
- **My roster:** tap M / E / N on a calendar, upload a CSV or Excel (.xlsx) file, or paste rows from a spreadsheet. Dates are read day first (03/11/2026 = 3 November). Doctors can upload or edit a month until the end of its 6th (Pakistan time); from the 7th only the coordinator can, and doctors ask under Swaps & changes.
- **Swaps & changes:**
  - *Swap with a colleague* or *hand a duty over*: nothing changes until the colleague accepts, then both rosters update.
  - *Move your own duty* to another day or shift: takes effect immediately.
  - Every upload, edit, swap and move is kept in a change log.
- **Hospital roster:** doctors open on their own department and can switch to any other department or *All departments (master rota)*. They see who is on which shift, but nothing that totals hours or coverage: no summary numbers, no Checks tab, no over-12-hour marks on colleagues, no "Uncovered" labels outside their own department, and their Excel download is only the day-by-day sheet. Coordinators (and MSA staff) see everything. Day-by-day board with Morning / Evening / Night columns, filterable by department, with Pakistan public holidays marked. Islamic holidays for 2027 are expected dates and may move a day with moon sighting.
- **Download month as Excel:** one file per month with three sheets (*By day*, *By doctor* with M/E/N codes and hours, and the *Change log*). Use it as a backup and for printing.
- **Extended duties (over 12 hours):** a doctor who saves a duty stretch longer than 12 hours (e.g. Night then Morning = 18 h) is asked for a reason and the request goes to the coordinator, with WhatsApp opening to the MSA office. Coordinators get a pop-up (and a list in the Checks tab) to *Approve* or *Don't approve*; WhatsApp then opens to tell the doctor, who also gets a pop-up. Stretches created by swaps or moves are sent for approval automatically; coordinators' own entries are approved automatically.
- **Change log:** coordinators only. Doctors see just the requests they sent or received (enforced in `firestore.rules`).
- **Consultants:** a tab for every doctor listing the consultants' OPD (clinic number, speciality, time slots and days), with search, a speciality filter, and *In OPD today* / *In clinic now* (Pakistan time). The coordinator uploads the hospital's daily OPD report in the Team tab; only the OPD sheet's schedule columns are kept (no attendance or patient numbers). Stored with the MSA number in `settings/contact`, so it adds no reads.
- **Time of day and weather:** the header photo follows the sky. Around sunrise and sunset (Pakistan times, month by month) it fades to the dusk photo, and after dark to the night photo with the lights on (`assets/hospital-dusk*-v2.webp`, `assets/hospital-night*-v2.webp`, each downloaded only when needed). Live weather for Islamabad / Rawalpindi from Open-Meteo (free, no key, checked at most every 30 minutes per device; no Firebase use) adds rain, drizzle, a thunderstorm with lightning, snow, fog or heavy cloud over the photo, and the clock shows the temperature, e.g. "Sat 31 Oct · 21° Clear". Preview any look by adding `?sky=dusk`, `?sky=night`, `?wx=rain`, `?wx=storm`, `?wx=fog` or `?wx=snow` to the address.
- **Look and feel:** one line-icon set across the app (no emoji), icons on section headings, a bottom tab bar on phones (icons with short labels, counts on the icons), coloured initials on every name on the roster, today's row highlighted (this month's roster starts at today, with "Show 1–7 Nov" to see earlier days), a "My next duty" card for doctors at the top of the roster (or "You're on duty now" with time left), a floating **Today** button that brings you back to today when you've scrolled away or are on another month, and a **Month | Week** switch right under the month name (full width on phones, with a "New" tag until first used): Week view is a 7-day strip (dots show which shifts are filled, red for uncovered) with the chosen day's Morning, Evening and Night below, arrows to move a week (crossing into the next month as needed); doctors on phones get Week by default, and the choice is remembered on the device, illustrated empty states, shimmering placeholders while loading, a gentle fade when switching tabs and a press effect on buttons. The incident form is five short steps (Who & where → What happened → Treatment → Evidence → Review) with a progress bar; each step is checked before moving on, the draft (including the step) is kept on the device, and the last step shows the whole report to check before submitting. Checked in light and dark mode at 360 px, 390 px, tablet and desktop widths.
- **Live clock:** Pakistan time and date on a clock face, with a frosted "glass pill" along the bottom of the photo: Morning · Evening · Night blocks, the current one filling up as the shift goes and showing the time left (e.g. "Evening · 2h 45m"). Worked out on the device (no database use).
- **Welcome quote:** the opening screen (once per visit) shows a short quote for doctors, from 118: Qur'an, hadith, Pakistani voices (Edhi, Iqbal, Quaid-e-Azam), medicine (Osler, Hippocrates, Nightingale, Gawande…), wisdom (Sa'di, Seneca, Tagore…) and 20 lines of our own. Each device goes through all of them in a shuffled order before any repeats. The screen stays about a third of a second per word (3–7 s after the quote appears); tap to skip. Edit the list in `QUOTES` in index.html.
- **Calendar export:** My roster has "Download for my calendar", an .ics file of the month's saved duties (Pakistan time, Night ends 08:00 next day, reminder 1 hour before each shift). Before downloading, a pop-up explains the calendar won't follow later swaps: delete the old duty and download again. iPhone: tap → Add all. Android: open with the Calendar app, or import at calendar.google.com. Runs in the browser, no database reads.
- **Feedback button:** every page ends with "Send feedback", which opens WhatsApp with a ready-made message. It goes to the feedback number set in the Team tab, or the MSA number if none is set.
- **Leave management:** everyone on the roster first chooses their Head of Department (Radiology, Anaesthesia and MSA don't: the coordinator is their HOD, so their leave goes to the MSA office): Dr Madiha Sadiq (Gynaecology), Dr Mahek (Medicine), Dr Saeed (Surgery) or Dr Anum Hina Azam (Paediatrics); all ER MOs are under Dr Saeed and don't choose (the coordinator's app corrects any saved under someone else and moves their waiting leave), other ER doctors pick the HOD of their specialty. The coordinator links each HOD to their account in the Team tab. In the **Leave** tab doctors apply for Casual (annual), Sick, Emergency or Ex-Pakistan leave with a confidential reason (only the doctor, their HOD and coordinators can read it; `leaves/`), and WhatsApp opens to their HOD. For every duty during the leave the app checks whether someone else from that station is on the same shift, lists free colleagues, and lets the doctor ask one to cover (a normal hand-over request). The HOD sees the verdict ("All duties stay covered" / "2 of 3 duties would leave the station without a doctor"), who else in the department is already away, and can approve only once every duty is covered, except Emergency leave, which can be approved with a warning; the MSA coordinator can approve Emergency leave directly, and leave from an HOD (or before an HOD is linked) goes to the coordinator. On approval the doctor's remaining duties in those days come off the roster (logged in the change log), the roster shows "On leave" on those days (`onleave/`, no reason), WhatsApp opens to the doctor with the decision, and the HOD gets a button to tell the MSA office. HODs can't edit rosters, but they can fill an empty shift: on the roster, shifts marked Uncovered in a department their team works in get an **Allot** button (pick a team member; the duty is added to their roster, logged, and WhatsApp opens to tell them), and in a leave request each uncovered duty lists free team members to allot it to (the duty moves from the doctor going on leave to the colleague).
- **Cover stays within the department:** a duty in someone's leave only counts as covered if another doctor from the *same HOD department* (Medicine, Gynaecology, Surgery or Paediatrics) is on that shift at that station. A doctor from another department on the same shift doesn't count. The colleagues offered for *Ask* (doctor) and *Allot to* (HOD) are also only from that department; same-station doctors are listed first. HODs (and the coordinator) also get **All <department> doctors (N)…** on each uncovered duty, which lists every doctor in that department with their status (free, already busy that day, already on that shift, on leave) and allots the duty to whoever they pick.
- **HODs' own leave:** HODs are never asked to choose an HOD. When an HOD applies for leave it goes to the MSA office, and the coordinator approves it from the Leave tab. Their Edit profile shows *You're the HOD of …*.
- **Everyone who has registered (coordinator only, Team tab):** **Download staff list (Excel)** saves name, email, WhatsApp, department, designation, HOD and status (approved, waiting, not on the duty roster) for everyone who has made a profile; **Copy all emails** copies them as one comma-separated list.
- **Consultants' phone numbers (Team tab → Consultants' phone numbers):** upload an Excel/CSV with Name and Mobile (optionally Speciality, Rank, OPD days, Time slot), paste name–number lines, or edit one by one. Numbers are stored in the database (`settings/contact.consultantPhones`, visible to approved staff only), never in the code. They're matched to the OPD schedule by name (ranks and titles ignored for matching, but always shown), survive new OPD uploads, and consultants without an OPD slot (on call, OT) still appear under their speciality. The Consultants tab shows each number with Call and WhatsApp, and long lists fold up by speciality.
- **Absence reports (Leave tab, coordinator and HODs only):** report a doctor *Absent*, *Late arrival* (with time), *Left early* (with time) or *Left without handover*, for a date and shift (the doctor's rostered duty is shown). HODs can only report doctors in their own department; the coordinator can report anyone. The doctor sees it under *Absence reports about you* (read only) and gets a WhatsApp; an HOD's report also offers *Let the MSA office know*. The coordinator closes each report choosing *No deduction*, *Casual leave* (half or full day, taken off the Casual balance) or *Without pay* (shown under the balance). Reporters can withdraw an open report. Stored in `absences/` (rules: doctor, their HOD and coordinators can read; only coordinators close).
- **Leave allowances (HR policy):** Casual 10, Annual 14 and Sick 10 days a year (1 January to 31 December, every calendar day counts). Emergency leave uses Casual days and Ex-Pakistan uses Annual days. Doctors see *My leave balance* in the Leave tab and the form shows how many days a request uses and what's left; going over the balance asks the doctor to confirm and shows the HOD a red *Over balance* line, but the HOD can still approve. HODs see their team's balances and the coordinator sees everyone's. Balances count approved leave from the on-leave list (which now records the leave type, never the reason). To change the allowances, edit `LEAVE_POOLS` in `index.html`.
- **Incident report tab:** the hospital's incident form (EPC-RWP-QA-F-02) online, for every approved staff member, plus **Download the blank form (Word)** (`assets/forms/QA-2-Incident-Report-Form.docx`) for anyone who wants paper. The online form has every field of the paper one, with **None / N/A / Unknown** buttons because the form forbids blanks, the JCI reportable events as tick boxes, and a confirmation tick in place of a signature. Drafts are kept on the device until submitted. Each report gets a reference (e.g. IR-20261108-RU2O) and is saved in `incidents/`: the reporter sees their own reports and their status; coordinators get a count on the tab, open each report, add the unit/department head's comments, set the status (New, Under review, Sent to Quality Assurance, Closed), print or save any report as a PDF laid out like the paper form, and download all reports as Excel. **Evidence:** up to 3 photos (shrunk on the phone to about 100–300 KB each) and one voice note of up to a minute (recorded in the app or chosen as a file) can be attached; they're saved with the report in `incidents/{id}/files` in the same step (no Cloud Storage, so it works on the free plan) and shown in the report and the printed copy. Videos are too large for the free plan: after submitting, "Send video evidence on WhatsApp" opens a chat with the MSA office with the reference filled in.
- **Code Blue form (same tab, switch at the top):** one report per resuscitation in three short steps: patient, resuscitation, outcome. Saved in `codeblues/`; the reporter sees their own and coordinators see all. Coordinators get the month's events, revived (ROSC) and ROSC rate. False alarms and reports marked *Not counted* are left out, and two reports that look like the same call are flagged. Each report prints to PDF, and a month downloads as Excel.
- **Expected staff (Team tab, coordinators only):** the coordinator uploads the hospital's "Doctors List" Word file (.docx: a heading per designation, then tables of specialty rows and #, Employee ID, Name, Remarks). It's read on the coordinator's device and saved to `settings/staff`, which only coordinators can read; the list is never a file on the website. Names can also be pasted as "Name, Department, Designation, WhatsApp" lines. Each name is matched to an account by the words in the name (Dr, Muhammad, Syed and similar ignored; an account that fits several names is only a "possible"); "Link to an account" fixes a wrong or missing match. The panel shows "X of Y registered", totals by designation and specialty, an **Invite** button per person, and **Copy reminder for the WhatsApp group** listing everyone still missing. Upload a newer file any time to replace the list.
- **Required profile details:** a full name (letters, no digits), a valid WhatsApp number and the sign-in email are required at sign-up. Anyone already signed up with a missing or invalid name or number is stopped at "Complete your profile" until they fix it. Once an approved doctor's profile is complete, their name and number are locked: "Ask to change name or number" sends a request that the coordinator approves or declines in the Team tab (a banner shows when requests are waiting). Department and designation can still be changed freely.
- **Station cover prompts:** when a station (department) has nobody on a shift, today or later, every MO on duty in another station of the same cover group gets a pop-up: "ICU / HDU has no doctor on Night, Fri 30 Oct. Are you covering it as well?". **Yes** → the roster, On duty now and Checks show "Covered by Dr. X (ER)". **No** → WhatsApp opens to the MSA office, and the coordinator gets a "Station not covered" pop-up. Other designations are only asked when no MO in the group is on that shift. Cover groups are set in the Team tab (default: ER and the IPD wards cover each other; ICU / HDU, Anaesthesia and Radiology only themselves). Answers are stored in `cover/`.
- **Cross-department swaps:** doctors can swap with or hand over to a colleague in any department. Each duty keeps the department it belongs to (stored as `away` on the roster), so after an ER/ICU swap the ICU doctor appears on the ER roster for that shift (tagged ↔ ICU / HDU), and coverage checks, On duty now and the Excel all count it for ER.
- **Swap request pop-up:** when a colleague sends you a swap or hand-over request, a pop-up appears on whatever page you're on (live, no refresh), with *Review now* and *Later*. Each request pops up once per visit, and again next time the site is opened if it's still unanswered.
- **WhatsApp nudges:** after sending a swap or hand-over request, or accepting / declining one, WhatsApp opens by itself with a ready-written message to the colleague; the doctor just taps Send. If the phone blocks it, a *Send on WhatsApp* button appears instead, and the WhatsApp buttons in *Swaps & changes* stay available. Free; it uses the number in their profile and no extra Firebase usage.
- **Announcement banner:** coordinators post a message from the Team tab (Notice, Important or Urgent, with an optional end date). It shows as a slim line just below the hospital photo (above "Medical staff"), or above the content on the other tabs, for everyone including the sign-in page. The coloured dot shows the level (blue Notice, amber Important, pulsing red Urgent). It scrolls like a ticker when it's long. Doctors can hide Notice and Important banners; Urgent ones stay until removed.
- **Department rota upload** (coordinators, under *Edit rosters*): one Excel/CSV file with many doctors. Accepts *doctor · date · shift* rows, a *By day* sheet (names under Morning / Evening / Night), or a *By doctor* grid (day numbers across, M/E/N in cells). The site's own Excel download can be uploaded straight back. Names are matched to profile names; unknown names are listed before anything is saved.
- **Send rota to the MSA:** doctors who can't upload get a WhatsApp button that sends their rota to the MSA office. The number is set by a coordinator in the Team tab and stored in the database (`settings/contact`), readable only by approved staff.
- **Closed months:** once a month is over (Pakistan time), doctors can no longer change it; coordinators still can.
- **Designation** (required for doctors): MO, SMO, Registrar or Senior Registrar. Shown next to names on the board (MO / SMO / Reg / SR), in the Team tab, swap lists and the Excel download. Doctors who signed up before this was added are asked to fill it in.
- **Departments:** ER · IPD-1 / Gynae · IPD-1 / NICU (Paediatrics) · IPD-2 (Medicine) / Dialysis · OT / IPD-4 (Surgery) · ICU / HDU · Anaesthesia · Radiology · MSA.
- **Checks:** uncovered shifts per department, anyone on duty more than 12 hours without a break (e.g. Night then Morning = 18 h), and doctors who haven't uploaded.
- **Team** (coordinators only): approve or reject sign-ups, remove access, and mark staff who don't do duties (e.g. MSA) as *not on the duty roster*. They keep access but stay off the board, the checks and swap lists.

## Screenshots

The home page opens with the hospital photo and the full logo:

![Home page: hospital roster board under the hospital photo](docs/home.webp)

On the other tabs the logo shrinks into a slim bar that stays at the top:

![My roster: calendar for picking Morning, Evening and Night shifts](docs/my-roster.webp)

On a phone, in dark mode:

<img src="docs/phone.webp" alt="Phone view in dark mode" width="300">

*Screenshots show the built-in example month; the doctors in them are made up.*

## One-time setup (about 10 minutes, free)

### 1. Create the Firebase project
1. Go to <https://console.firebase.google.com> and click **Create a project** (e.g. `eastridge-rosters`). Google Analytics is not needed.
2. On the project home, click the **Web** icon (`</>`) to add a web app. Give it any nickname; skip Firebase Hosting.
3. Firebase shows a `firebaseConfig` block. Copy those values into **`firebase-config.js`** in this repository, replacing the placeholders.

### 2. Turn on sign-in
1. **Build → Authentication → Get started**.
2. Under **Sign-in method**, enable **Email/Password**.
3. Enable **Google** too (Add new provider → Google → Enable, pick a support email, Save). The "Continue with Google" button is already switched on in `firebase-config.js`.
4. Under **Settings → Authorized domains**, click **Add domain** and add your Vercel address (`eastridgerosters.vercel.app`).

### 3. Create the database and lock it down
1. **Build → Firestore Database → Create database**. Pick a location near you (for Pakistan, e.g. `asia-south1` Mumbai). Start in **production mode**.
2. Open the **Rules** tab, replace everything with the contents of **`firestore.rules`** from this repository, and click **Publish**.

### 4. Put the site online with Vercel (one time)
1. Go to <https://vercel.com/new> and sign in with your GitHub account.
2. Find **Eastridge-Rosters** in the list and click **Import**. (If it isn't listed, click *Adjust GitHub App Permissions* and allow the repository.)
3. Leave every setting as it is (`vercel.json` in this repository already tells Vercel it's a static site) and click **Deploy**.
4. Vercel gives you an address, for this project `https://eastridgerosters.vercel.app`. Add that domain to Firebase's **Authorized domains** (step 2.4).

From then on, every change pushed to `main` goes live by itself in under a minute.

**Phone notifications and duty reminders** need three environment variables in Vercel (**Settings → Environment Variables**, tick *Production*, then redeploy). Never put them in this repository.
- `VAPID_PRIVATE_KEY`: signs every notification.
- `CRON_SECRET`: any long random text. It stops strangers from starting the reminders.
- `FIREBASE_SERVICE_ACCOUNT`: the whole content of the JSON file from Firebase console → **Project settings → Service accounts → Generate new private key**.

`api/remind.js` then runs three times a day and reminds each doctor: for a Morning duty between 8 and 9 pm the evening before, for Evening and Night 5 to 6 hours before. To change the times, edit `crons` in `vercel.json` (times there are UTC, Pakistan time minus 5 hours).

### 5. Make yourself the coordinator
1. Open the site, click **Create an account**, and fill in your details. You'll see **Waiting for approval** and **your user ID**. Copy it.
2. In the Firebase console: **Firestore Database → Data → Start collection**. Collection ID: `admins`. Document ID: *paste your user ID*. Add any field (e.g. `role` = `coordinator`) and **Save**.
3. Reload the site. You're now the coordinator, with a **Team** tab where you approve doctors.
   If you don't do duties yourself, press **Reject** on your own profile in the Team tab so you don't appear on the roster. You stay coordinator.

### 6. Invite the doctors
Send them the site link. Each doctor creates an account, then appears in your **Team** tab to approve.

## Who can do what (enforced by `firestore.rules`)

| | Not approved | Approved doctor | Coordinator |
|---|---|---|---|
| See rosters and the change log | ✗ | ✓ | ✓ |
| Upload / edit rosters | ✗ | own, until the 6th of that month | ✓ (for anyone) |
| Ask to swap, hand over or move a duty (current and future months) | ✗ | ✓ | ✓ (for anyone) |
| Change a month that's over | ✗ | ✗ | ✓ |
| See other departments, summary numbers, Checks tab | ✗ | ✗ (own department only) | ✓ |
| Upload a department rota file | ✗ | ✗ | ✓ |
| Accept or decline a swap | ✗ | only if it was sent to them | ✓ |
| Approve doctors, remove access | ✗ | ✗ | ✓ |
| Change own department or designation | ✓ | ✓ | ✓ |
| Change own name or WhatsApp number | ✓ (before approval) | only by asking; the coordinator approves | ✓ (for anyone) |
| Make someone a coordinator | ✗ | ✗ | Firebase console only |

A doctor's roster can be saved only by that doctor, a coordinator, the doctor's HOD (allotting duties, approving leave), or a colleague accepting that doctor's swap or hand-over request in the same save. Every change is recorded in the change log with who made it.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app (one page, no build step). |
| `manifest.webmanifest`, `sw.js` | Phone-app settings and the offline helper. Bump `VERSION` in `sw.js` if phones ever seem stuck on an old copy. |
| `vercel.json` | Vercel settings: static site, no build, caching and security headers (Content-Security-Policy, HSTS, Permissions-Policy). If you add a new outside service, add its address to the Content-Security-Policy or the browser will block it. |
| `assets/` | Hospital logo, favicon and the hospital photo used on the home page. |
| `assets/vendor/` | Firebase 12.19.0 (app, auth, firestore, app-check compat builds from the `firebase` npm package) and SheetJS 0.20.3 (from cdn.sheetjs.com), served from this site so no outside server can change the code the app runs. To upgrade, replace the files, change the file names in `index.html` and `sw.js`, and bump `VERSION`. |
| `docs/` | Screenshots used in this README. |
| `firebase-config.js` | Your Firebase project settings. These values are not secret; access is controlled by the rules. |
| `firestore.rules` | Database security rules. Paste into the Firebase console, or deploy with `npm run deploy:rules`. |
| `tests/rules.test.mjs` | 189 automated checks of the security rules (`npm install && npm run test:rules`, needs Java). |
| `tests/app.test.mjs` | Runs the real app in a browser against the rules: leave approval and cover requests, and accepting swaps (`npm run test:app`, needs Java and `npx playwright install chromium`). |

Before `firebase-config.js` is filled in, the site shows a **Connect a database** screen with an example month you can explore. Nothing is saved there.

## Device security

- **Signing out wipes the device:** unsent incident and Code Blue drafts (patient details, photos), unsaved roster changes and the offline copy of the roster are removed.
- **"This is a shared computer"** (tick box on the sign-in screen, remembered on that computer): the sign-in lasts only while the tab is open, no offline copy is kept, and drafts live only in that tab. Use it on ward PCs.
- **App Check:** paste the reCAPTCHA v3 site key from Firebase → App Check into `APP_CHECK_SITE_KEY` in `firebase-config.js`. Watch Firebase → App Check → Firestore for a week; once nearly all requests show as verified, click **Enforce**.

## Updating the security rules

Whenever `firestore.rules` changes in this repository, copy it into **Firebase → Firestore Database → Rules** and click **Publish** (or run `npm run deploy:rules`). The website updates by itself; the rules don't.

## Upload file layouts

One row per duty (two shifts on one day can be written `M+E`):
```
date,shift
01/11/2026,Morning
02/11/2026,Night
05/11/2026,M+E
```

One row per day, mark the shifts:
```
date,morning,evening,night
01/11/2026,X,,
02/11/2026,,,X
```

## Free-tier limits

Each visit downloads only what's needed: doctors' profiles, the month on screen (coordinators also get last month), and swap requests waiting for an answer. The change log loads only when *Swaps & changes* is opened. With 60 doctors that is about 126 records per doctor visit (185 for a coordinator), against Firebase's free allowance of 50,000 reads a day.

Firebase's free Spark plan allows 50,000 reads and 20,000 writes per day, which is plenty for a hospital department. No credit card is needed.
