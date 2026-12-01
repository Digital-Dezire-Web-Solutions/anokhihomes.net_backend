require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const { runPaymentReminders, runBirthdays } = require("./smsReminders");

(async () => {
  await mongoose.connect(process.env.MONGO_URI); // use your connection variable
  const dry = process.argv[2] !== "send";
  await runPaymentReminders({ dryRun: dry });
  await runBirthdays({ dryRun: dry });
  process.exit(0);
})();