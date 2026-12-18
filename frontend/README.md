# Expense Tracker

A full-stack personal expense tracker. Record spending, search and filter transactions, and review where your money goes with monthly, daily and category charts. The interface is responsive and works on phones, tablets and desktops.

The web app is deployed on Vercel and the API on Render (`https://expense-tracker-6nhi.onrender.com`).

## Features

- Email and password sign up, sign in, password reset, password change and account deletion through Firebase Authentication
- Add, edit and delete expenses in seven categories, with amounts in Indian rupees
- Monthly budget with a progress meter, an even-pace marker and a daily "safe to spend" amount
- Quick entry: earlier descriptions are suggested and fill in the category and amount
- Expenses page with a month and day calendar strip, daily groups with totals, category filters, sort and search across every month
- Overview page with this month's spending against budget, a month-to-date chart, comparison with the same point last month, category breakdown and recent activity
- Analytics page with monthly (3, 6 or 12 months), weekday and daily charts, category share and a category summary table
- Responsive layout: sidebar on desktop, bottom navigation and bottom-sheet forms on mobile
- Every API request is verified on the server with a Firebase ID token, and each user can only access their own data

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router, Recharts, Lucide icons, Poppins (self-hosted) |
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
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── frontend
    ├── public
    ├── src
    │   ├── components     Layout, modal, charts, shared UI
    │   ├── context        Auth and expenses state
    │   ├── lib            Firebase, API client, formatting helpers
    │   ├── pages          Login, signup, overview, expenses, analytics, account
    │   ├── App.css
    │   ├── App.jsx
    │   └── main.jsx
    ├── .env.example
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
cp .env.example .env
```

Fill in `backend/.env`:

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `FIREBASE_PROJECT_ID` | Firebase project id |
| `FRONTEND_URL` | Allowed frontend origin(s), comma separated, no trailing slash |
| `PORT` | Optional, defaults to 5000 |

```bash
npm run dev
```

The API runs at `http://localhost:5000`. Check `http://localhost:5000/api/health`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
```

Fill in `frontend/.env` with the web app values from Firebase console > Project settings > Your apps:

| Variable | Description |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project id |
| `VITE_FIREBASE_APP_ID` | Firebase app id |
| `VITE_API_URL` | Optional. Must start with `http://` or `https://`. Leave empty locally to use `http://localhost:5000` |

```bash
npm run dev
```

Open `http://localhost:5173`.

## API

All routes except the health check require an `Authorization: Bearer <Firebase ID token>` header.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | Server and database status |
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
- Environment variables: `MONGODB_URI`, `FIREBASE_PROJECT_ID`, `FRONTEND_URL` (your Vercel URL)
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

- Secrets live in environment variables and are excluded by `.gitignore`. Only the `.env.example` templates are committed.
- The Firebase web configuration is not a secret, but the MongoDB connection string is.
- Inputs are validated on the server, and search terms are escaped before use in database queries.
