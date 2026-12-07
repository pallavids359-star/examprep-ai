# GenPrep

Exam preparation for **NEET, JEE and KCET** — practice, mock tests, live tests and lecturer assignments, with
admin, lecturer and student portals. Live at **https://www.genprep.online**.

## Folders

The code is grouped **by feature** (auth, questions, live tests, assignments, results…).
The full map, the rules, and how a request flows are in **[ARCHITECTURE.md](ARCHITECTURE.md)**.

```
genprep/
├── client/src/
│   ├── App.jsx                every page address
│   ├── api/axios.js           the one way to call the server
│   ├── components/            shared: layout/, ui/, questions/, question-picking/
│   ├── features/<feature>/    pages/ + components/ for each feature
│   ├── context/ hooks/ utils/ content/ styles/
├── server/src/
│   ├── server.js · app.js     start the API · the Express app
│   ├── routes.js              every API address in one place
│   ├── modules/<feature>/     <feature>.routes.js + controllers + services
│   ├── models/                MongoDB collections
│   ├── middleware/ config/ shared/
├── server/scripts · seed · test
├── api/index.js               runs the API as a Vercel function
├── supabase/setup.sql         Question Bank Portal setup
└── .github/workflows/         nightly sync, daily backup, keep-awake
```

## Run on your computer

```
cd server
copy .env.example .env      # then fill in the values
npm install
npm run dev                 # API on http://localhost:5000 (runs src/server.js)

cd ../client
npm install
npm run dev                 # website on http://localhost:5173 (calls the API through /api)
```

## Checks before pushing

```
cd server && npm test       # automated tests
cd server && npm run check  # every require() points to a real file and export
cd client && npm run build  # the site must build without errors
```

## Deploy

| Part | Where | From |
|---|---|---|
| Website | Vercel project **genprep** → www.genprep.online | `manchestertechnologies-com/genprep`, folder `client` |
| API | Render `examprep-ai-1.onrender.com` (the site forwards `/api` there, see `client/vercel.json`) | `pallavids359-star/examprep-ai`, folder `server` |

Push both: `git push mt main` and `git push origin main`.
Secrets live only in `server/.env` (local) and the Render / Vercel environment settings — never in git.
See `server/.env.example` for the list.

## Roles

- **Admin (head lecturer)** — everything: questions, syllabus, mock and live tests, results, lecturers, students, app errors.
- **Lecturer** — assignments for their sections, picking questions for live-test subjects given to them.
- **Student** — practice, mock tests, live tests, assignments, results, analytics. Students never see other students' marks.

## Question Bank Portal sync

Questions come from the Supabase Question Bank Portal. The nightly GitHub Action (`.github/workflows/sync.yml`)
calls the API to copy new and changed questions; edits made in GenPrep are written back. Details: `SUPABASE_SYNC.md`.
GitHub secrets needed: `MONGO_URI`, `CRON_SECRET`, `SITE_URL`.
