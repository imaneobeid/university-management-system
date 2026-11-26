const round1 = (n) => Math.round(n * 10) / 10;

// Grade scale: A+ 90+, A 80+, B 70+, C 60+, D 50+, F below 50
const gradeFor = (pct) =>
  pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : 'F';

module.exports = { round1, gradeFor };
