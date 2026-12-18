const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // Firebase Authentication user id. Absent on accounts created before the
    // Firebase migration until the owner signs in and verifies their email.
    firebaseUid: { type: String, unique: true, sparse: true },
    name: { type: String, trim: true, default: "" },
    email: { type: String, lowercase: true, trim: true, index: true },
    // Legacy field from the previous email and password login. Never written now.
    password: { type: String, select: false },
    // Monthly spending limit in rupees. Zero means no budget is set.
    monthlyBudget: { type: Number, default: 0, min: 0, max: 1000000000 },
    // True once legacy data for this email has been checked and merged.
    legacyChecked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
