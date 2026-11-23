const User = require("../models/User");

// ✏️ the field on User that points to the sponsor/parent
const PARENT_FIELD = "referredBy";

module.exports = async function getUplineIds(userId) {
  const ids = [];
  const seen = new Set([String(userId)]);

  let current = await User.findById(userId).select(PARENT_FIELD);

  while (current && current[PARENT_FIELD]) {
    const parentId = String(current[PARENT_FIELD]);
    if (seen.has(parentId)) break; // guards against a loop in bad data
    seen.add(parentId);
    ids.push(current[PARENT_FIELD]);
    current = await User.findById(parentId).select(PARENT_FIELD);
  }

  return ids;
};