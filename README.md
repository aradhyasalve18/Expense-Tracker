# Expense Tracker

A full-stack expense tracker that you can talk to. Say "75 for ticket to Lonavala" and it prepares the entry, picks the category and saves it once you confirm. Built with React, Express, MongoDB and Firebase, with two small Naive Bayes models written from scratch and Gemini for harder sentences.

**Live demo:** https://expense-tracker-omega-nine-58.vercel.app/

The web app runs on Vercel and the API on Render (`https://expense-tracker-6nhi.onrender.com`). The free Render server sleeps when idle, so the first load can take up to a minute.

## Highlights

- **Hybrid assistant:** common commands are handled in the browser; only harder sentences go to Gemini
- **ML without libraries:** category suggestion and intent classification, both in plain JavaScript
- **Safe by design:** additions, edits and deletions need confirmation, and the Gemini key stays on the server
- **Tested:** automated tests for the parsing, models, periods and forecast

## Features

- Email and password sign up, sign in, password reset, password change and account deletion through Firebase Authentication
- Add, edit and delete expenses in seven categories, with amounts in Indian rupees
- Monthly budget with a progress meter, an even-pace marker and a daily "safe to spend" amount
- Quick entry: earlier descriptions are suggested and fill in the category and amount
- Expenses grouped by day with daily totals, plus search, month, category and sort controls
- Overview page with this month's spending against budget, a month-to-date chart, comparison with the same point last month, category breakdown and recent activity
- Analytics page with monthly (3, 6 or 12 months), weekday and daily charts, category share and a category summary table
- Voice and chat assistant to add, edit, delete and search expenses, with confirmation before any change
- On-device category suggestion and intent classification (Naive Bayes), with Gemini for sentences they cannot handle
- Month-end spending estimate and a category suggestion accuracy check
- Responsive layout: sidebar on desktop, bottom navigation and bottom-sheet forms on mobile
- Every API request is verified on the server with a Firebase ID token, and each user can only access their own data

## Assistant and ML

| Part | How it works |
| --- | --- |
| Speech to text | Browser Web Speech API (`en-IN`). Chrome may send audio to Google |
| Intent model | Naive Bayes over words and word pairs; learns in the browser from confirmed Gemini results |
| Category model | Naive Bayes over words and character trigrams, trained on starter words and your expenses |
| Gemini | Called by the backend for harder sentences. Receives the sentence and today's date, not your expense list. On the free tier, Google may use this content to improve its products |
| Forecast | Daily average of recent spending (not machine learning) |

Example commands: "75 for ticket to Lonavala", "change lunch amount to 150", "delete lunch", "when did I watch Avengers Doomsday?", "how much did I spend this month?", "analysis of last week", "how much on food from 5 to 20 December?"

While a new entry is waiting for confirmation, you can correct it ("no, it was 150") when Gemini is set up.

### Limitations

- Voice input needs a browser with speech recognition, such as Chrome, and is set to Indian English
- The models start from a small set of examples, so their accuracy on real-world speech has not been measured
- Sentences learned from Gemini are stored only in that browser

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router, Recharts, Lucide icons, Bricolage Grotesque (self-hosted) |
| Authentication | Firebase Authentication (client SDK) and Firebase Admin token verification |
| Backend | Node.js, Express, Mongoose, Helmet |
| Database | MongoDB Atlas |
| Hosting | Vercel (frontend), Render (backend) |

## How it works

1. The browser signs the user in with Firebase and receives an ID token.
2. The frontend sends the token in the `Authorization: Bearer` header with every API request.
3. The Express API verifies the token with `firebase-admin`, finds or creates the matching MongoDB user, and scopes every query to that user.

## Project structure

```
.
├── backend
│   ├── models
│   │   ├── Expense.js
│   │   └── User.js
│   ├── assistant.js       Gemini route
│   ├── env.example
│   ├── package.json
│   └── server.js
└── frontend
    ├── public
    ├── src
    │   ├── components     Layout, modal, charts, shared UI
    │   ├── context        Auth and expenses state
    │   ├── lib            Models, command and date parsing, API client, Firebase
    │   ├── pages          Login, signup, overview, expenses, analytics, account
    │   ├── App.css
    │   ├── App.jsx
    │   └── main.jsx
    ├── env.example
    ├── test               Automated tests
    ├── index.html
    ├── package.json
    ├── vercel.json
    └── vite.config.js
```

## Getting started

### Prerequisites

- Node.js 18 or later
- A MongoDB database (MongoDB Atlas free tier works)
- A Firebase project with **Authentication > Sign-in method > Email/Password** enabled

### 1. Backend

```bash
cd backend
npm install
cp env.example .env
```

Fill in `backend/.env`:

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `FIREBASE_PROJECT_ID` | Firebase project id |
| `FRONTEND_URL` | Allowed frontend origin(s), comma separated, no trailing slash |
| `PORT` | Optional, defaults to 5000 |
| `GEMINI_API_KEY` | Optional. Key from Google AI Studio, for harder sentences |
| `GEMINI_MODEL` | Optional, defaults to `gemini-3.5-flash-lite` |

```bash
npm run dev
```

The API runs at `http://localhost:5000`. Check `http://localhost:5000/api/health`.

### 2. Frontend

```bash
cd frontend
npm install
cp env.example .env
```

Fill in `frontend/.env` with the web app values from Firebase console > Project settings > Your apps:

| Variable | Description |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project id |
| `VITE_FIREBASE_APP_ID` | Firebase app id |
| `VITE_API_URL` | Optional. Leave empty locally to use `http://localhost:5000` |

```bash
npm run dev
```

Open `http://localhost:5173`.

## Tests

```bash
cd frontend
npm test
```

## API

All routes except the health check require an `Authorization: Bearer <Firebase ID token>` header.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | Server and database status |
| POST | `/api/assistant` | Turn a sentence into a command. Body: `{ "text": "...", "today": "YYYY-MM-DD" }`, limited to 10 per minute per user |
| GET | `/api/auth/me` | Current user |
| GET | `/api/budget` | Monthly budget |
| PUT | `/api/budget` | Set the monthly budget. Body: `{ "monthlyBudget": 20000 }`, use 0 to remove |
| GET | `/api/expenses` | List expenses. Optional `category` and `search` query parameters |
| GET | `/api/expenses/:id` | Get one expense |
| POST | `/api/expenses` | Create an expense |
| PUT | `/api/expenses/:id` | Update an expense |
| DELETE | `/api/expenses/:id` | Delete an expense |
| DELETE | `/api/account` | Delete the user's expenses and profile data |
| GET | `/api/analytics/by-category` | Totals per category |
| GET | `/api/analytics/by-month` | Totals for the last 12 months |
| GET | `/api/analytics/by-day` | Totals for the last 30 days |

Expense body:

```json
{ "name": "Groceries", "amount": 450.5, "category": "Food", "date": "2026-12-07" }
```

Categories: Food, Transport, Shopping, Entertainment, Health, Utilities, Other.

## Deployment

### Backend on Render

- Root directory: `backend`
- Build command: `npm install`
- Start command: `npm start`
- Environment variables: `MONGODB_URI`, `FIREBASE_PROJECT_ID`, `FRONTEND_URL` (your Vercel URL), `GEMINI_API_KEY`, `GEMINI_MODEL`
- Health check path: `/api/health`

The free Render tier sleeps after inactivity, so the first request can take up to a minute. The app shows a notice while the server wakes up.

### Frontend on Vercel

- Root directory: `frontend`
- Framework preset: Vite
- Environment variables: the four `VITE_FIREBASE_*` values, plus `VITE_API_URL` set to the Render URL
- `vercel.json` rewrites all routes to `index.html` so page refreshes work

### Firebase

Add your Vercel domain under **Authentication > Settings > Authorized domains**.

## Security notes

- Secrets live in environment variables and are excluded by `.gitignore`. Only the `env.example` templates are committed.
- The Firebase web configuration is not a secret, but the MongoDB connection string is.
- Inputs are validated on the server, and search terms are escaped before use in database queries.
