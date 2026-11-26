// "Attended" = present + late
module.exports = function summarize(records) {
  const c = { present: 0, absent: 0, late: 0 };
  records.forEach((r) => (c[r.status] += 1));
  const total = records.length;
  const percentage = total ? Math.round(((c.present + c.late) / total) * 1000) / 10 : null;
  return { ...c, total, percentage };
};
