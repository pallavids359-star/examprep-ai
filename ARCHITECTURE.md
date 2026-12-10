# GenPrep: how the code is organised

The code is grouped **by feature**: everything for one part of the product (auth, questions, live tests,
assignments, results…) sits in one folder. Both the website (`client/`) and the API (`server/`) follow this.

```
genprep/
├── client/                    website (React 19 + Vite + Tailwind 4)
├── server/                    API (Node + Express 5 + MongoDB/Mongoose)
├── api/index.js               runs the API as a Vercel function (uses server/src/app.js)
├── supabase/setup.sql         Question Bank Portal setup
└── .github/workflows/         nightly question sync, daily backup, keep-awake ping
```

---

## Server (`server/`)

```
server/
├── index.js                   tiny: starts src/server.js (kept for old "node index.js" start commands)
├── package.json               npm start | npm run dev | npm test | npm run check
├── .env.example               every setting the server needs (copy to .env)
├── src/
│   ├── server.js              starts the server: checks settings, connects MongoDB, listens
│   ├── app.js                 the Express app: security headers, JSON, health check, DB connect,
│   │                          rate limits, then all routes, then 404 and the error handler
│   ├── routes.js              EVERY API address in one place: plugs in each module's routes
│   │                          with the right login / role check
│   ├── config/                env.js (required settings), db.js (MongoDB), cloudinary.js, supabaseSources.js
│   ├── middleware/            auth.js (protect = must be logged in), roles.js (isAdmin, isLecturer),
│   │                          security.js (headers, rate limit, 404, error handler), upload.js (images)
│   ├── models/                MongoDB collections: User, Exam, Subject, Chapter, Topic, Question, Test,
│   │                          TestAttempt, Assignment, Progress, Bookmark, QuestionReport, Otp, …
│   ├── shared/                helpers used by several modules:
│   │                          http.js (handle, userError, isValidId, toId), questionFormat.js,
│   │                          questionShape.js, swapChoices.js, college.js, errorLog.js, sendEmail.js
│   └── modules/               one folder per feature
│       ├── auth/              register, login, profile, password reset         /api/auth
│       ├── syllabus/          exams, subjects, chapters, concepts               /api/exams …, /api/admin/chapters
│       ├── questions/         question bank, bulk import, counts                /api/admin/questions …
│       ├── images/            question images                                   /api/images, /api/admin/upload
│       ├── question-reports/  ⚑ wrong-question reports, full marks              /api/attempts/:id/flags, /api/admin/question-reports
│       ├── tests/             mock tests (admin ones made like assignments)    /api/tests, /api/admin/tests
│       ├── attempts/          taking a test, scoring, results, reports          /api/attempts
│       ├── progress/          student dashboard, analytics, history             /api/progress
│       ├── bookmarks/         saved questions                                   /api/bookmarks
│       ├── live-tests/        live tests: head lecturer, lecturers, students    /api/admin/live-tests, /api/lecturer, /api/live-tests
│       ├── assignments/       assignments: lecturers and students               /api/lecturer/assignments, /api/assignments
│       ├── students/          student list and details (head lecturer)          /api/admin/students
│       ├── overview/          head lecturer home numbers                        /api/admin/overview
│       ├── app-errors/        crash reports                                     /api/app-errors, /api/admin/app-errors
│       └── sync/              Question Bank Portal (Supabase) sync              /api/sync, /api/admin/sync
├── scripts/                   backup.js, restore.js, check-structure.js, manual-tests/
├── seed/                      one-off admin scripts (create admin, load syllabus, fixes, publishAllDrafts …)
└── test/                      automated tests (npm test)
```

### Inside a module

| File | Job |
|---|---|
| `<feature>.routes.js` | URL → controller function. Exports routers by who uses them: `student`, `lecturer`, `admin`, `public`. |
| `<name>.controller.js` | Reads the request, checks it, uses models/services, sends the reply. |
| other `.js` files | The feature's logic (services), e.g. `scoreAttempt.js`, `liveSchedule.js`, `supabaseSync.js`. |

### How a request flows

```
browser → /api/attempts/123/report
  app.js        security headers → JSON → settings check → database connect → rate limit
  routes.js     /attempts  →  modules/attempts/attempts.routes.js (student router, login checked)
  routes file   GET /:id/report  →  report.controller.js  myReport
  controller    models (TestAttempt, Question) + services (attemptReport.js) → JSON reply
  errors        handle() in shared/http.js turns any error into { message } with the right status
```

### Rules that keep it tidy

1. **Routes only in `*.routes.js`**, and every group is plugged in from `src/routes.js`, so all URLs are in one place.
2. **Controllers never import other controllers.** Anything shared lives in a service file of its module or in `src/shared/`.
3. **One way to handle errors:** wrap controllers in `handle("name", async (req, res) => …)` from `shared/http.js`
   and `throw userError("message", status)` for problems the user should see. No stack traces reach users.
4. **Login and role checks happen once per group** in `routes.js` (`/api/admin` → protect + isAdmin, `/api/lecturer` → protect + isLecturer).
5. **Settings only from `.env`** (see `.env.example`); `config/env.js` stops the server with a clear message if one is missing.
6. Run **`npm run check`** before pushing: it verifies every `require()` points to a real file and every imported name exists.

---

## Website (`client/src/`)

```
client/src/
├── main.jsx                   starts React: error boundary, toasts, confirm dialog, "server waking up" banner
├── App.jsx                    every page address (URL → page), with the login / role guards
├── api/axios.js               the ONE way to call the server: adds the login token, retries while the
│                              server wakes up, turns errors into readable messages
├── context/                   AuthContext (who is logged in), ExamContext (chosen exam)
├── hooks/                     useTestSession (timer, autosave), useAntiCheat
├── content/                   text: site details, user guides
├── utils/                     reportError (sends crashes to App errors), ripple (button effect)
├── styles/                    index.css, theme.css, premium.css (ivory & gold look), fonts.css
├── components/                pieces used by MANY features
│   ├── layout/                AdminLayout, LecturerLayout, StudentLayout, AuthShell, route guards, BackLink
│   ├── ui/                    buttons/cards (premium, ui), Loading, Skeleton, Toaster, ConfirmDialog,
│   │                          MultiSelect, PasswordInput, Wizard, ErrorBoundary, WakeUpBanner, uiHelpers
│   ├── questions/             QuestionBody, QuestionView, MathText, ReportQuestion, QuestionTypeCounts,
│   │                          liveHelpers, assignmentHelpers
│   └── question-picking/      shared by assignments AND live tests: PaperQuestionCard, SwapDialog,
│                              ConceptNav, QuestionPreviewModal, SyllabusSteps
└── features/                  one folder per feature: pages/ (screens) + components/ (its own parts)
    ├── site/                  Landing, Privacy & Terms, Not found
    ├── auth/                  Login, Register, Forgot password
    ├── account/               Profile, Delete account
    ├── dashboard/             student dashboard, welcome, admin dashboard, lecturer home
    ├── practice/              practice setup, mock tests, revise, the test screen
    ├── results/               my results, result, live report, analytics, admin results, attempt detail
    ├── questions/             question bank, question form, drafts, bulk upload, counts, reported questions
    ├── syllabus/              manage chapters and concepts
    ├── mock-tests/            admin mock tests: list, 5-step form, check and publish
    ├── students/              student list, student detail
    ├── lecturers/             lecturer accounts
    ├── live-tests/            admin live tests, live test form/review, lecturer picking, student live tests
    ├── assignments/           lecturer assignments, assignment form/review, student assignments
    ├── app-errors/            App errors page
    └── help/                  user guide pages
```

### Rules

1. **Pages live in `features/<feature>/pages/`** and are only imported by `App.jsx`. Pages never import other pages.
2. A part used by **one** feature stays in that feature's `components/`; used by **several** → `src/components/`.
3. **All server calls go through `api/axios.js`** (never `fetch` directly), so login, retries and errors behave the same everywhere.
4. Check before pushing: `cd client && npm run build` must finish with no errors.

---

## "Server error" when opening the site

The API runs on Render's free plan, which **sleeps after 15 minutes** without visitors. The first visit then waits
about a minute while it starts, and the website's `/api` forwarding gives up sooner, so pages showed "server error".

Fixed in three ways:

1. **`.github/workflows/keep-awake.yml`** pings `/api/health` every 10 minutes, so the server stays awake.
2. **`client/src/api/axios.js`** retries reads and login (3s, 6s, 9s, 12s) while the server is waking, showing
   "Waking up the server…" instead of an error.
3. Clear messages: "The server is starting up. Please wait a moment and try again."

The permanent fix is a paid Render plan (never sleeps), or running the API on Vercel with the site.
