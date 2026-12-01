const mongoose = require("mongoose");

const SmsLogSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  type: String,
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 400 },
});

module.exports = mongoose.model("SmsLog", SmsLogSchema);