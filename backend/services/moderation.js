const BLOCKLIST = ['fuck', 'shit', 'bitch', 'cunt', 'nigger', 'faggot'];
function isLocallyBlocked(text) {
  const normalized = String(text).toLowerCase();
  return BLOCKLIST.some(word => new RegExp(`\\b${word}\\b`, 'i').test(normalized));
}
module.exports = { isLocallyBlocked };
