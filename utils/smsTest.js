require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const sendDltSms = require("./sendDltSms");

// Dummy values, in the same order as the {var}/{otp} placeholders
const DUMMY = {
//   AH_REGISTRATION_OTP: ["123456"],
//   AH_ASSOCIATE_APPROVED: ["ANH1001"],
//   AH_BOOKING_APPROVED_ASSOCIATE: ["Ravi Kumar", "Suresh Patil", "1250000"],
//   AH_BOOKING_CONFIRMED_CUSTOMER: [
//     "Suresh Patil",
//     "Green Valley Plot",
//     "12,50,000",
//   ],
//   AH_PAYMENT_RECEIVED_CUSTOMER: [
//     "Suresh Patil",
//     "125000",
//     "Green Valley Plot 12",
//   ],
//   AH_PAYMENT_RECEIVED_ASSOCIATE: ["Ravi Kumar", "125000", "Suresh Patil"],
//   AH_PAYOUT_GENERATED: ["Ravi Kumar", "18450", "PAY20261015A0265"],
//   AH_BOOKING_CANCELLATION_WARNING: ["Shabbeer", "Green Valley Plot 12", "01-10-2026"],
// AH_AGREEMENT_PAYMENT_REMINDER: ["Shabbeer", "125000", "Green Valley Plot 12", "01-10-2026"],
//   AH_FULL_PAYMENT_REGISTRY: ["Shabbeer", "Green Valley Plot 12"],
//   AH_ASSOCIATE_OFFER_NOTIFICATION: [
//     "Shabbeer",
//     "Offer title",
//     "01-10-2026 to 30-11-2026",
//   ],
// AH_BOOKING_CAN_WARNING: ["Shabbeer", "Green Valley Plot 12", "01-10-2026"],
//   AH_AGRE_PAYMENT_REMINDER: ["Shabbeer", "125000", "01-10-2026"],
  AH_ASSOCIATE_BIRTHDAY: ["Shabbeer"],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const phone = String(process.argv[2] || process.env.TEST_PHONE || "")
    .replace(/\D/g, "")
    .slice(-10);
  const only = process.argv[3];

  if (phone.length !== 10) {
    console.log("Usage: node utils/smsTest.js <10-digit-phone> [TEMPLATE_KEY]");
    console.log("Templates:", Object.keys(DUMMY).join(", "));
    process.exit(1);
  }
  if (only && !DUMMY[only]) {
    console.log("Unknown template:", only);
    console.log("Templates:", Object.keys(DUMMY).join(", "));
    process.exit(1);
  }

  const keys = only ? [only] : Object.keys(DUMMY);
  console.log(`Sending ${keys.length} SMS to ${phone}...\n`);

  const summary = [];
  for (const key of keys) {
    console.log(`--- ${key}`);
    const accepted = await sendDltSms(key, phone, DUMMY[key]);
    summary.push({ template: key, accepted });
    await sleep(1500);
  }

  console.log("\nSummary");
  console.table(summary);
  console.log(
    "accepted = API queued it. Check the apitxt panel log for real delivery.",
  );
  process.exit(0);
})();
