const Offer = require("../models/Offer");
const User = require("../models/User");
const sendDltSms = require("./sendDltSms");
const { short } = require("./smsHelpers");
const { notifyUser } = require("./notify");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dmy = (d) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
    .format(new Date(d))
    .replace(/\//g, "-");

// promotional SMS only between 9 AM and 9 PM IST
const inSendWindow = () => {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
  return h >= 9 && h < 21;
};

const notifyAgentsOfOffer = async (offerId, senderId = null) => {
  try {
    const now = new Date();
    const offer = await Offer.findById(offerId);

    // only live offers
    if (!offer || offer.status !== "active") return;
    if (offer.startDate && offer.startDate > now) return; // cron sends it later
    if (offer.endDate && offer.endDate < now) return;
    if (offer.notifiedAt) return;
    if (!inSendWindow()) return; // cron sends it after 9 AM

    // claim it atomically so it can only be sent once
    const claimed = await Offer.findOneAndUpdate(
      { _id: offer._id, notifiedAt: null },
      { $set: { notifiedAt: new Date() } },
      { new: true },
    );
    if (!claimed) return;

    const agents = await User.find({ role: "agent", status: "active" }).select(
      "name phone",
    );

    const shortTitle = (t, n = 30) => {
      const s = String(t || "")
        .replace(/["“”]/g, "")
        .trim();
      if (s.length <= n) return s;
      const cut = s.slice(0, n);
      return cut.slice(0, cut.lastIndexOf(" ") > 10 ? cut.lastIndexOf(" ") : n);
    };

    const title = shortTitle(offer.title);
    const info =
      offer.startDate && offer.endDate
        ? `${dmy(offer.startDate)} to ${dmy(offer.endDate)}`
        : offer.endDate
          ? `Valid till ${dmy(offer.endDate)}`
          : "Open for all associates";

    let sent = 0;
    for (let i = 0; i < agents.length; i += 20) {
      const batch = agents.slice(i, i + 20);
      const results = await Promise.all(
        batch.map((a) =>
          sendDltSms("AH_ASSOCIATE_OFFER_NOTIFICATION", a.phone, [
            short(a.name),
            title,
            info,
          ]),
        ),
      );
      sent += results.filter(Boolean).length;

      // in-app notification (adjust type/referenceModel to your notification schema)
      await Promise.all(
        batch.map((a) =>
          notifyUser({
            user: a._id,
            sender: senderId,
            title: "New Offer",
            message: `${offer.title} is now live. Check Offers for details.`,
            type: "system",
            referenceId: offer._id,
            referenceModel: "Offer",
          }).catch(() => {}),
        ),
      );
      await sleep(1000);
    }
    console.log(
      `Offer "${offer.title}": SMS accepted for ${sent}/${agents.length} agents`,
    );
  } catch (err) {
    console.log("notifyAgentsOfOffer failed:", err.message);
  }
};

module.exports = notifyAgentsOfOffer;
