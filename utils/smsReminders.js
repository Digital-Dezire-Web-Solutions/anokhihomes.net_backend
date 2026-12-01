const cron = require("node-cron");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const User = require("../models/User");
const SmsLog = require("../models/SmsLog");
const sendDltSms = require("../utils/sendDltSms");
const { short, rs, getPlotLabel } = require("../utils/smsHelpers");
const { istDate, daysBetween, dmy, parseDob } = require("../utils/dateHelpers");

const REMIND_DAYS_BEFORE = 2; // due day + 2 days before = 3 messages
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// one record per message; unique key makes double-sending impossible
const claim = async (key, type) => {
  try {
    await SmsLog.create({ key, type });
    return true;
  } catch (e) {
    if (e.code === 11000) return false;
    throw e;
  }
};
const release = (key) => SmsLog.deleteOne({ key }).catch(() => {});

const STAGES = [
  { stage: "booking", template: "AH_BOOKING_CAN_WARNING" },
  { stage: "agreement", template: "AH_AGRE_PAYMENT_REMINDER" },
];

/* ---------------- payment reminders ---------------- */
const runPaymentReminders = async ({ dryRun = false } = {}) => {
  const today = istDate();

  const bookings = await Booking.find({
    status: "pending",
    $or: [
      { "paymentSchedule.booking.paid": false },
      { "paymentSchedule.agreement.paid": false },
    ],
  }).select("customer colony plot paymentSchedule");

  const jobs = [];
  for (const booking of bookings) {
    for (const s of STAGES) {
      const slot = booking.paymentSchedule?.[s.stage];
      if (!slot || slot.paid || !slot.date) continue;

      const due = istDate(slot.date);
      const left = daysBetween(today, due);
      if (left < 0 || left > REMIND_DAYS_BEFORE) continue; // overdue or too early

      jobs.push({ booking, ...s, slot, due });
    }
  }

  if (!jobs.length) {
    console.log("Payment reminders: nothing due today");
    return;
  }

  const [customers, paidRows] = await Promise.all([
    User.find({
      _id: { $in: [...new Set(jobs.map((j) => String(j.booking.customer)))] },
    }).select("name phone"),
    Payment.aggregate([
      {
        $match: {
          booking: { $in: jobs.map((j) => j.booking._id) },
          status: "approved",
        },
      },
      {
        $group: {
          _id: { booking: "$booking", type: "$paymentType" },
          total: { $sum: "$amount" },
        },
      },
    ]),
  ]);

  const customerMap = new Map(customers.map((c) => [String(c._id), c]));
  const paidMap = new Map(
    paidRows.map((r) => [`${r._id.booking}:${r._id.type}`, r.total]),
  );

  let sent = 0;
  for (const j of jobs) {
    const customer = customerMap.get(String(j.booking.customer));
    if (!customer?.phone) continue;

    let vars;
    if (j.stage === "agreement") {
      const paid = paidMap.get(`${j.booking._id}:agreement`) || 0;
      const dueAmount = Math.round((j.slot.amount - paid) * 100) / 100;
      if (dueAmount <= 0) continue;
      vars = [short(customer.name), rs(dueAmount), dmy(j.due)];
    } else {
      const plot = await getPlotLabel(j.booking.colony, j.booking.plot);
      vars = [short(customer.name), plot, dmy(j.due)];
    }

    if (dryRun) {
      console.log("[dry run]", j.template, customer.phone, vars);
      continue;
    }

    const key = `${j.template}:${j.booking._id}:${today}`;
    if (!(await claim(key, j.template))) continue; // already sent today

    const ok = await sendDltSms(j.template, customer.phone, vars);
    if (ok) sent++;
    else await release(key); // retry on the next run
    await sleep(300);
  }
  console.log(`Payment reminders: ${sent} sent, ${jobs.length} due`);
};

/* ---------------- birthdays (agents only) ---------------- */
const runBirthdays = async ({ dryRun = false } = {}) => {
  const today = istDate();
  const [y, m, d] = today.split("-").map(Number);
  const leapYear = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

  const agents = await User.find({
    role: "agent",
    status: "active",
    dob: { $nin: [null, ""] },
  }).select("name phone dob");

  let sent = 0;
  for (const a of agents) {
    const dob = parseDob(a.dob);
    if (!dob) continue;

    const isToday = dob.month === m && dob.day === d;
    const leapDay = !leapYear && dob.month === 2 && dob.day === 29 && m === 2 && d === 28;
    if (!isToday && !leapDay) continue;

    if (dryRun) {
      console.log("[dry run] AH_ASSOCIATE_BIRTHDAY", a.phone, a.name);
      continue;
    }

    const key = `AH_ASSOCIATE_BIRTHDAY:${a._id}:${y}`;
    if (!(await claim(key, "AH_ASSOCIATE_BIRTHDAY"))) continue;

    const ok = await sendDltSms("AH_ASSOCIATE_BIRTHDAY", a.phone, [short(a.name)]);
    if (ok) sent++;
    else await release(key);
    await sleep(300);
  }
  console.log(`Birthday SMS: ${sent} sent`);
};

/* ---------------- schedule ---------------- */
const safe = (name, fn) => async () => {
  try {
    await fn();
  } catch (e) {
    console.log(`${name} failed:`, e.message);
  }
};

const startSmsReminders = () => {
  const tz = { timezone: "Asia/Kolkata" };
  cron.schedule("0 10,16 * * *", safe("Payment reminders", runPaymentReminders), tz);
  cron.schedule("30 9,15 * * *", safe("Birthday SMS", runBirthdays), tz);
};

module.exports = { startSmsReminders, runPaymentReminders, runBirthdays };