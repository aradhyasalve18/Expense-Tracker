require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const admin = require("firebase-admin");

const User = require("./models/User");
const Expense = require("./models/Expense");

const PORT = process.env.PORT || 5000;
const CATEGORIES = Expense.schema.path("category").enumValues;

// ── Configuration checks ─────────────────────────────────
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Add it to backend/.env or the Render environment.");
  process.exit(1);
}
if (!process.env.FIREBASE_PROJECT_ID) {
  console.error("FIREBASE_PROJECT_ID is not set. Add it to backend/.env or the Render environment.");
  process.exit(1);
}

// Only the project id is needed to verify Firebase ID tokens.
admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });

// ── App and middleware ───────────────────────────────────
const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:4173",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/$/, ""))
    .filter(Boolean),
];

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header (health checks, curl) are allowed.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "20kb" }));

// ── Database ─────────────────────────────────────────────
mongoose
  .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 })
  .then(async () => {
    console.log("MongoDB connected");
    // Drops the legacy unique email index and builds the Firebase uid index.
    await User.syncIndexes();
    await Expense.syncIndexes();
  })
  .catch((err) => console.error("MongoDB error:", err.message));

// ── Helpers ──────────────────────────────────────────────
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatExpense(doc) {
  const o = doc.toObject();
  return {
    id: o._id,
    name: o.name,
    amount: o.amount,
    category: o.category,
    date: o.date.toISOString().slice(0, 10),
    created_at: o.createdAt,
    updated_at: o.updatedAt,
  };
}

function parseExpense(body = {}) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return { error: "Description is required." };
  if (name.length > 100) return { error: "Description must be 100 characters or fewer." };

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter an amount greater than zero." };
  if (amount > 1000000000) return { error: "Amount is too large." };

  if (!CATEGORIES.includes(body.category)) return { error: "Choose a valid category." };

  const date = typeof body.date === "string" ? body.date : "";
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return { error: "Enter a valid date." };
  }

  return {
    value: {
      name,
      amount: Math.round(amount * 100) / 100,
      category: body.category,
      date: parsed,
    },
  };
}

// Finds the MongoDB user for a verified Firebase token, creating it on first
// sign-in. Accounts that existed before the Firebase migration are merged in
// once the Firebase email is verified, so old expenses are kept.
async function resolveUser(decoded) {
  const email = (decoded.email || "").toLowerCase();

  let user = await User.findOne({ firebaseUid: decoded.uid });
  if (!user) {
    try {
      user = await User.create({ firebaseUid: decoded.uid, email, name: decoded.name || "" });
    } catch (err) {
      if (err.code !== 11000) throw err;
      user = await User.findOne({ firebaseUid: decoded.uid });
    }
  }

  if (!user.legacyChecked && decoded.email_verified && email) {
    const legacy = await User.findOne({ email, firebaseUid: { $exists: false } });
    if (legacy) {
      await Expense.updateMany({ user_id: legacy._id }, { $set: { user_id: user._id } });
      await User.deleteOne({ _id: legacy._id });
    }
    user.legacyChecked = true;
    await user.save();
  }

  return user;
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required." });
  }

  let decoded;
  try {
    decoded = await admin.auth().verifyIdToken(header.slice(7));
  } catch (err) {
    return res.status(401).json({ error: "Your session is invalid or has expired. Sign in again." });
  }

  try {
    req.user = await resolveUser(decoded);
    next();
  } catch (err) {
    console.error("resolveUser failed:", err);
    res.status(500).json({ error: "Could not load your account. Try again." });
  }
}

// ── Routes ───────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "error",
    db: connected ? "connected" : "disconnected",
  });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email } });
});

app.post("/api/assistant", requireAuth, require("./assistant"));

app.get("/api/budget", requireAuth, (req, res) => {
  res.json({ monthlyBudget: req.user.monthlyBudget || 0 });
});

app.put("/api/budget", requireAuth, async (req, res) => {
  try {
    const value = Number(req.body?.monthlyBudget);
    if (!Number.isFinite(value) || value < 0) return res.status(400).json({ error: "Enter a budget of zero or more." });
    if (value > 1000000000) return res.status(400).json({ error: "Budget is too large." });
    req.user.monthlyBudget = Math.round(value * 100) / 100;
    await req.user.save();
    res.json({ monthlyBudget: req.user.monthlyBudget });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not save the budget." });
  }
});

app.delete("/api/account", requireAuth, async (req, res) => {
  try {
    await Expense.deleteMany({ user_id: req.user._id });
    await User.deleteOne({ _id: req.user._id });
    res.json({ message: "Account data deleted." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not delete account data." });
  }
});

app.get("/api/expenses", requireAuth, async (req, res) => {
  try {
    const { category, search } = req.query;
    const query = { user_id: req.user._id };
    if (typeof category === "string" && CATEGORIES.includes(category)) query.category = category;
    if (typeof search === "string" && search.trim()) {
      query.name = { $regex: escapeRegex(search.trim()), $options: "i" };
    }
    const expenses = await Expense.find(query).sort({ date: -1, createdAt: -1 });
    res.json(expenses.map(formatExpense));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load expenses." });
  }
});

app.get("/api/expenses/:id", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid expense id." });
    const expense = await Expense.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!expense) return res.status(404).json({ error: "Expense not found." });
    res.json(formatExpense(expense));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load the expense." });
  }
});

app.post("/api/expenses", requireAuth, async (req, res) => {
  try {
    const { value, error } = parseExpense(req.body);
    if (error) return res.status(400).json({ error });
    const expense = await Expense.create({ ...value, user_id: req.user._id });
    res.status(201).json(formatExpense(expense));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not save the expense." });
  }
});

app.put("/api/expenses/:id", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid expense id." });
    const { value, error } = parseExpense(req.body);
    if (error) return res.status(400).json({ error });
    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, user_id: req.user._id },
      value,
      { new: true, runValidators: true }
    );
    if (!expense) return res.status(404).json({ error: "Expense not found." });
    res.json(formatExpense(expense));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not update the expense." });
  }
});

app.delete("/api/expenses/:id", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid expense id." });
    const expense = await Expense.findOneAndDelete({ _id: req.params.id, user_id: req.user._id });
    if (!expense) return res.status(404).json({ error: "Expense not found." });
    res.json({ message: "Deleted", id: req.params.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not delete the expense." });
  }
});

// ── Analytics (server-side aggregates) ───────────────────
app.get("/api/analytics/by-category", requireAuth, async (req, res) => {
  try {
    const data = await Expense.aggregate([
      { $match: { user_id: req.user._id } },
      { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $project: { _id: 0, category: "$_id", total: { $round: ["$total", 2] }, count: 1 } },
    ]);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load analytics." });
  }
});

app.get("/api/analytics/by-month", requireAuth, async (req, res) => {
  try {
    const data = await Expense.aggregate([
      { $match: { user_id: req.user._id } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$date" } },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 12 },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: "$_id", total: { $round: ["$total", 2] }, count: 1 } },
    ]);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load analytics." });
  }
});

app.get("/api/analytics/by-day", requireAuth, async (req, res) => {
  try {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - 29);
    since.setUTCHours(0, 0, 0, 0);
    const data = await Expense.aggregate([
      { $match: { user_id: req.user._id, date: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id", total: { $round: ["$total", 2] }, count: 1 } },
    ]);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load analytics." });
  }
});

// ── Fallbacks ────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: "Route not found." }));

app.use((err, req, res, next) => {
  // Malformed JSON bodies and similar client errors.
  if (err.status && err.status < 500) return res.status(err.status).json({ error: "Invalid request." });
  console.error(err);
  res.status(500).json({ error: "Unexpected server error." });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
