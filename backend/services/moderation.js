// First line of defence: works even when the AI is unavailable or out of quota.
const WORDS = [
  'fuck', 'fucks', 'fucked', 'fucker', 'fucking', 'motherfucker', 'fck', 'fuk', 'wtf', 'stfu',
  'shit', 'shitty', 'bullshit', 'bitch', 'bitches', 'bastard', 'asshole', 'dickhead', 'prick', 'wanker',
  'cunt', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'retard', 'retarded', 'kys',
  // Common Hindi abuse written in English letters.
  'chutiya', 'chutiye', 'chutia', 'madarchod', 'maderchod', 'behenchod', 'bhenchod', 'bahenchod',
  'bhosdike', 'bhosdi', 'bsdk', 'gandu', 'gaandu', 'harami', 'haramkhor', 'randi', 'lauda', 'lavda', 'lawda', 'kamina', 'kamine'
];
const PHRASES = [/\bkill\s+(yourself|urself)\b/, /\bgo\s+die\b/, /\bteri\s+maa?\s+ki\b/];
const HINDI = ['चूतिया', 'मादरचोद', 'बहनचोद', 'भोसड़ी', 'भोसडी', 'गांडू', 'गाँडू', 'हरामी', 'रंडी'];
const LOOKALIKES = { '@': 'a', $: 's', '0': 'o', '1': 'i', '3': 'e', '!': 'i', '*': 'u' };

// Matches repeated letters ("shiiit") and spelled-out words ("s h i t"), but only as whole words.
const PATTERNS = WORDS.flatMap(word => {
  const letters = [...word];
  const stretched = letters.map(c => `${c}+`).join('');
  const spelled = letters.join('[\\s._*-]+');
  return [new RegExp(`(?<![a-z])(?:${stretched}|${spelled})(?![a-z])`)];
});

function isLocallyBlocked(text) {
  const raw = String(text).normalize('NFKC').toLowerCase();
  const plain = raw.replace(/[@$013!*](?=[a-z])/g, c => LOOKALIKES[c]); // "sh!t" reads as "shit".
  return HINDI.some(word => raw.includes(word))
    || [raw, plain].some(t => [...PATTERNS, ...PHRASES].some(pattern => pattern.test(t)));
}
module.exports = { isLocallyBlocked };
