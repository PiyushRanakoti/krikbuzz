function allowChatMessage(windows, userId, now = Date.now()) {
  const recent = (windows.get(String(userId)) || []).filter(timestamp => now - timestamp < 10000);
  if (recent.length >= 5) { windows.set(String(userId), recent); return false; }
  windows.set(String(userId), [...recent, now]);
  return true;
}
module.exports = { allowChatMessage };
