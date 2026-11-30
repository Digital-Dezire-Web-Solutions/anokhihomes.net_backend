// controllers/verifyOtp.js
const crypto = require("crypto");
const Otp = require("../models/Otp");
const hash = (o) => crypto.createHash("sha256").update(String(o)).digest("hex");

exports.verifyOtp = async (req, res) => {
  const phone = String(req.body.phone || "")
    .replace(/\D/g, "")
    .slice(-10);
  const rec = await Otp.findOne({ phone });
  if (!rec)
    return res.status(400).json({ msg: "OTP expired, request a new one" });
  if (rec.attempts >= 5)
    return res.status(429).json({ msg: "Too many attempts" });

  if (rec.otpHash !== hash(req.body.otp)) {
    rec.attempts += 1;
    await rec.save();
    return res.status(400).json({ msg: "Invalid OTP" });
  }
  rec.verified = true;
  await rec.save();
  res.json({ success: true, msg: "OTP verified" });
};
