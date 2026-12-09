# CNS — Neurology Residency Grading

A website for grading neurology residents. Consultants fill in score sheets on the website (or a Google Form),
and every grade goes into the **Masterfile** Google Sheet, where the program sees every consultant's grades.
Everyone gets their own Google Sheet automatically at their first grade (given or received). From then on it
updates by itself a few seconds after every new or changed grade (website or Google Form). Consultants get the grades
they gave, residents the grades they received. The evaluations list can be filtered by name, grading sheet, year
level and date range.

Built like Life Dashboard (same look, plain HTML/CSS/JS, no build step, hosted free on GitHub Pages),
started fresh: no workouts, to-do list or neurology panel.

Live site (after publishing): `https://joeybacus.github.io/CNS/`

## Grading sheets

| Sheet | Status |
|---|---|
| **Oral Examination** (PNA Adult Neurology Specialty Board, Assessment Tool for Oral Examination v2) | Ready |
| Grand Rounds | Awaiting grading criteria |
| Ward Rotations | Awaiting grading criteria |
| Subspecialty Rotations | Awaiting grading criteria |
| Reporting | Awaiting grading criteria |
| Self-evaluation | Awaiting grading criteria |

### Oral Examination Score Sheet — how it works

1. The consultant types the **resident's name** (residents in the Users tab are suggested, and their year level fills in)
   and picks the **year level**. The **date** is set automatically to the day the sheet is accomplished.
2. In each of the 10 rows, click the box that fits. Its score appears in the **Score** column on the right, and the
   **total (out of 100)** adds itself up at the bottom. Clicking the same box again clears it.
3. Add **qualitative feedback / comments**, then **Submit** (it unlocks once all 10 rows are rated).
4. After submitting, the **Evaluator** (the signed-in consultant) and the date show on the sheet.
5. **Change grades** reopens it; **Save changes** updates the same record everywhere (stamped "last changed").
   Only the consultant who gave the grade (or an admin) can change it.
6. **Print to sign** prints the paper form — the same layout as the PNA sheet, with the chosen boxes marked,
   the total, the comments, and the evaluator's name under the signature line.

## Who uses it

| Role | Can |
|---|---|
| **Consultant** | Grade residents, change their own grades, print, get their own Google Sheet (made at their first grade) |
| **Resident** | See the grades they received (read only) |
| **Admin** | Everything above, plus **Masterfile** (all grades, averages per resident) and **People** (add users, invite links) |

Everyone signs in with their **email + a 6-letter access code**. The admin sends each person an **invite link**
(People → Invite link) that signs them in with one tap.

## The Google side

```
Masterfile Google Sheet  (+ the Apps Script in apps-script/Code.gs)
├── Users        name · email · role · year level · access code · link to their own sheet
├── Oral Exam    every evaluation from every consultant (one row each)
├── Summary      average / lowest / highest per resident (updates by itself)
├── Settings     program name, Drive folder, Google Form links
└── Form Responses 1   raw Google Form answers (if the form is used)

Drive folder "CNS Grading Sheets"
├── CNS grades — Dr. <consultant>   (the grades they gave)
├── CNS grades — Dr. <resident>     (the grades they received)
└── CNS — Oral Examination Score Sheet   (the Google Form)
```

Saving only writes the masterfile, so it stays fast and is the single source of truth. A person's own sheet is
made a few seconds after their first grade (or when they click **My Google Sheet**), is shared with them as
**view only**, and is rewritten from the masterfile after each of their grades is saved (and whenever they click the
button), so it never drifts. Residents get one only if they are in the Users tab under the same name.
View only applies to the sheet itself: consultants still change their grades on the website, because the script
writes for them as the masterfile's owner.

### Set up the Google side (once, about 10 minutes)

1. At [sheets.google.com](https://sheets.google.com) make a blank spreadsheet named **CNS Masterfile**.
2. **Extensions → Apps Script**. Delete what's there, paste all of `apps-script/Code.gs`, click **Save**.
3. In the toolbar choose **setup** → **Run** → allow access. The Users tab now has you as **Admin** with your access code.
4. Choose **createOralExamForm** → **Run**. The form's link is saved in the **Settings** tab.
5. **Deploy → New deployment → ⚙ Web app**. *Execute as:* **Me**. *Who has access:* **Anyone**. **Deploy**, then copy the
   **Web app URL** (ends in `/exec`). This is the **program link** — keep it private.
6. Open the CNS website, paste the program link, your email and your access code → **Sign in**.
7. **People → Add a person** for each consultant and resident. Each gets an access code (their own sheet is made at their first grade, given or received).
   Send each one their **Invite link** privately.

After changing `Code.gs`: **Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy** (the link stays the same).
If you type people straight into the Users tab instead, run **fillCodes** once to give them access codes.

### The Google Form option

The form has the same 10 criteria (each choice shows its score), **Name of evaluator** (a list of the consultants
and admins in the Users tab), the resident's name, year level and comments. Its top asks everyone to sign in with
the Google account registered in CNS.

- **The evaluator is the name chosen in the form**, not the signed-in account: a consultant using a colleague's phone
  just picks their own name. When the two differ, Source says "Google Form (sent from Dr. X's account)".
- The answer is written to the **Masterfile**, exactly like a website submission (Source = "Google Form"),
  and the consultant's and resident's own sheets update right after.
- Editing a form response later updates the same row — choosing a different evaluator name moves the grade to them.
- A form grade can also be changed or printed on the website.
- Adding a consultant on the website adds them to the form's list. If you type consultants straight into the
  Users tab, run **refreshFormEvaluators** once.

The website shows **Use the Google Form instead** on the home page once the form exists.

## Try it without Google

On the sign-in page, **Try the demo** as a consultant, resident or admin. The demo uses made-up people and keeps its
grades in that browser only.

## Preview on the Mac

```bash
python3 -m http.server 8099 --directory ~/JARVIS/CNS
```

Then open http://localhost:8099.

## Project layout

```
index.html            the page
css/tokens.css        colours and sizes (from Life Dashboard)
css/app.css           the app
css/print.css         the printed paper form
js/app.js             screens: sign in, home, score sheet, masterfile, people, settings
js/api.js             talks to the Apps Script (fetch, with a script-tag fallback) + demo mode
js/forms/oral-exam.js the Oral Examination criteria and scores
js/forms/registry.js  the list of grading sheets (add new ones here)
apps-script/Code.gs   the Google Sheets / Drive / Forms backend
```

### Adding the next grading sheet

When the criteria for Grand Rounds, Ward rotations, Subspecialty rotations, Reporting or Self-evaluation arrive:
add a file like `js/forms/oral-exam.js`, mark it `ready: true` in `registry.js`, and add its tab, columns and
Google Form builder in `Code.gs`.

## Privacy

This repository is public (GitHub Pages). It holds **no names, emails, codes or links** — those live only in the
masterfile and in each person's browser. Never commit the program link or anyone's access code.

The Oral Examination rubric is © 2025 CWR Turalde for the PNA Adult Neurology Specialty Board; it is reproduced
for the training program's own grading, with the credit line kept on the printout.
