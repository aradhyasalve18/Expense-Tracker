const mongoose = require("mongoose");

const CATEGORIES = [
  "Food",
  "Transport",
  "Shopping",
  "Entertainment",
  "Health",
  "Utilities",
  "Other",
];

const expenseSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    amount: { type: Number, required: true, min: 0.01, max: 1000000000 },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
      default: "Other",
    },
    date: { type: Date, required: true },
  },
  { timestamps: true }
);

expenseSchema.index({ user_id: 1, date: -1 });

module.exports = mongoose.model("Expense", expenseSchema);
