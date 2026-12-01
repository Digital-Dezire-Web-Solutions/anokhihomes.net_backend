const User = require("../models/User");
const Colony = require("../models/Colony");
const sendDltSms = require("./sendDltSms");

// DLT variables are usually capped (~30 chars), so keep values short
const short = (v, n = 30) => String(v ?? "").slice(0, n);
const rs = (n) =>
  (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

// "Colony Name, Plot 12"
const getPlotLabel = async (colonyId, plotId) => {
  const colony = await Colony.findById(colonyId).select("name layout.plots");
  const plot = colony?.layout.plots.id(plotId);
  return short(`${colony?.name || "Plot"}${plot ? ` ${plot.plotNumber}` : ""}`);
};

const sendPaymentSms = async (booking, amount) => {
  try {
    const [customer, agent, plotLabel] = await Promise.all([
      User.findById(booking.customer).select("name phone"),
      User.findById(booking.agent).select("name phone"),
      getPlotLabel(booking.colony, booking.plot),
    ]);
    const amt = rs(amount);
    if (customer)
      sendDltSms("AH_PAYMENT_RECEIVED_CUSTOMER", customer.phone, [
        short(customer.name),
        amt,
        plotLabel,
      ]);
    if (agent)
      sendDltSms("AH_PAYMENT_RECEIVED_ASSOCIATE", agent.phone, [
        short(agent.name),
        amt,
        short(customer?.name),
      ]);
  } catch (e) {
    console.log("sendPaymentSms", e.message);
  }
};

const sendBookingApprovedSms = async (booking) => {
  try {
    const [customer, agent, plotLabel] = await Promise.all([
      User.findById(booking.customer).select("name phone"),
      User.findById(booking.agent).select("name phone"),
      getPlotLabel(booking.colony, booking.plot),
    ]);
    const amt = rs(booking.finalAmount);
    // customer-wording text lives in the *_ASSOCIATE template
    if (agent)
      sendDltSms("AH_BOOKING_APPROVED_ASSOCIATE", agent.phone, [
        short(agent.name),
        short(customer?.name),
        amt,
      ]);
    if (customer)
      sendDltSms("AH_BOOKING_CONFIRMED_CUSTOMER", customer.phone, [
        short(customer.name),
        plotLabel,
        amt,
      ]);
  } catch (e) {
    console.log("sendBookingApprovedSms", e.message);
  }
};

module.exports = { sendPaymentSms, sendBookingApprovedSms, short, rs, getPlotLabel };
