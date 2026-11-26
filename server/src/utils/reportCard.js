const Result = require('../models/Result');
const Student = require('../models/Student');
const { round1, gradeFor } = require('./grades');

// Average percentage per student for an exam (used for ranking)
async function examAverages(exam) {
  const agg = await Result.aggregate([
    { $match: { exam: exam._id } },
    { $group: { _id: '$student', total: { $sum: '$marks' }, n: { $sum: 1 } } },
  ]);
  return agg.map((a) => ({
    studentId: String(a._id),
    obtained: a.total,
    subjects: a.n,
    fraction: a.total / (a.n * exam.totalMarks),
  }));
}

// Full report card data for one student in one exam
async function buildReportCard(exam, student) {
  const results = await Result.find({ exam: exam._id, student: student._id }).populate('subject', 'name');
  const rows = results
    .map((r) => {
      const pct = round1((r.marks / exam.totalMarks) * 100);
      return {
        subject: r.subject?.name || 'Unknown',
        marks: r.marks,
        total: exam.totalMarks,
        percentage: pct,
        grade: gradeFor(pct),
      };
    })
    .sort((a, b) => a.subject.localeCompare(b.subject));

  const obtained = rows.reduce((sum, r) => sum + r.marks, 0);
  const possible = rows.length * exam.totalMarks;
  const percentage = possible ? round1((obtained / possible) * 100) : null;

  let rank = null;
  let rankedOf = 0;
  if (rows.length) {
    const all = await examAverages(exam);
    const mine = obtained / possible;
    rank = 1 + all.filter((a) => a.fraction > mine + 1e-9).length;
    rankedOf = all.length;
  }

  return {
    exam: { id: exam._id, name: exam.name, date: exam.date, totalMarks: exam.totalMarks },
    rows,
    obtained,
    possible,
    percentage,
    grade: percentage === null ? null : gradeFor(percentage),
    rank,
    rankedOf,
  };
}

// One row per student of the exam's class, with totals, grade and rank
async function summarizeExam(exam) {
  const students = await Student.find({ class: exam.class }).populate('user', 'name');
  const all = await examAverages(exam);
  const byId = Object.fromEntries(all.map((a) => [a.studentId, a]));

  return students
    .map((s) => {
      const a = byId[String(s._id)];
      const percentage = a ? round1(a.fraction * 100) : null;
      return {
        studentId: s._id,
        rollNo: s.rollNo,
        name: s.user?.name || '',
        subjects: a ? a.subjects : 0,
        obtained: a ? a.obtained : null,
        possible: a ? a.subjects * exam.totalMarks : null,
        percentage,
        grade: percentage === null ? null : gradeFor(percentage),
        rank: a ? 1 + all.filter((o) => o.fraction > a.fraction + 1e-9).length : null,
      };
    })
    .sort((x, y) => x.rollNo.localeCompare(y.rollNo, undefined, { numeric: true }));
}

module.exports = { buildReportCard, summarizeExam };
