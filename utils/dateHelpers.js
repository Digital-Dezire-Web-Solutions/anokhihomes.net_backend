// "today" (or any date) as YYYY-MM-DD in Indian time
const istDate = (d = new Date()) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// whole days from one YYYY-MM-DD to another (negative if overdue)
const daysBetween = (from, to) => {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000,
  );
};

// YYYY-MM-DD -> DD-MM-YYYY
const dmy = (ymd) => ymd.split("-").reverse().join("-");

// dob is a String: "YYYY-MM-DD" or "DD-MM-YYYY" / "DD/MM/YYYY" / "DD.MM.YYYY"
const parseDob = (dob) => {
  if (!dob) return null;
  const s = String(dob).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return { month: +m[2], day: +m[3] };
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return { month: +m[2], day: +m[1] };
  return null;
};

module.exports = { istDate, daysBetween, dmy, parseDob };