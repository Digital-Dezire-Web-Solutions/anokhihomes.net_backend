// controllers/sendOtp.js
const crypto = require("crypto");
const Otp = require("../models/Otp");
const sendDltSms = require("../utils/sendDltSms");

const hash = (o) => crypto.createHash("sha256").update(String(o)).digest("hex");

exports.sendOtp = async (req, res) => {
  const phone = String(req.body.phone || "")
    .replace(/\D/g, "")
    .slice(-10);
  if (phone.length !== 10)
    return res.status(400).json({ msg: "Invalid phone" });

  // 30s resend throttle
  const last = await Otp.findOne({ phone }).sort({ createdAt: -1 });
  if (last && Date.now() - last.createdAt < 30000)
    return res
      .status(429)
      .json({ msg: "Please wait before requesting another OTP" });

  const otp = crypto.randomInt(100000, 1000000);
  await Otp.deleteMany({ phone });
  await Otp.create({ phone, otpHash: hash(otp) });

  const ok = await sendDltSms("AH_REGISTRATION_OTP", phone, [otp]);
  if (!ok) return res.status(500).json({ msg: "Could not send OTP" });
  res.json({ success: true, msg: "OTP sent" });
};
