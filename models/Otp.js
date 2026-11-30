// models/Otp.js
const mongoose = require("mongoose");
const OtpSchema = new mongoose.Schema({
  phone: { type: String, required: true, index: true },
  otpHash: String,
  attempts: { type: Number, default: 0 },
  verified: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now, expires: 600 }, // auto-delete after 10 min
});
module.exports = mongoose.model("Otp", OtpSchema);
