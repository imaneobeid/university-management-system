const router = require('express').Router();
const Exam = require('../models/Exam');
const Result = require('../models/Result');
const Student = require('../models/Student');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');
const { buildReportCard, summarizeExam } = require('../utils/reportCard');
const writeReportCardPdf = require('../utils/reportCardPdf');
const { canAccessClass, canTeachSubject } = require('../utils/teacherScope');

router.use(authenticate);

const idOf = (v) => String(v?._id ?? v);
const classLabel = (c) => (c ? `${c.name}${c.section ? ' - ' + c.section : ''}` : '');
const byRoll = (a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true });

async function canView(user, student) {
  if (user.role === 'admin') return true;
  if (user.role === 'teacher') return canAccessClass(user, idOf(student.class));
  if (user.role === 'student') return idOf(student.user) === user.id;
  if (user.role === 'parent') return student.parent && idOf(student.parent) === user.id;
  return false;
}

// Mark-entry sheet: students of the exam's class with their mark in one subject
// GET /api/results/sheet?exam=<id>&subject=<id>
router.get('/sheet', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.query.exam);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    if (!(await canTeachSubject(req.user, exam.class, req.query.subject)))
      return res.status(403).json({ message: 'You do not teach this subject in this class' });
    const students = await Student.find({ class: exam.class }).populate('user', 'name');
    const results = await Result.find({
      exam: exam._id,
      subject: req.query.subject,
      student: { $in: students.map((s) => s._id) },
    });
    const markOf = Object.fromEntries(results.map((r) => [String(r.student), r.marks]));
    res.json({
      exam: { id: exam._id, name: exam.name, totalMarks: exam.totalMarks },
      rows: students
        .map((s) => ({
          studentId: s._id,
          rollNo: s.rollNo,
          name: s.user?.name || '',
          marks: markOf[String(s._id)] ?? null,
        }))
        .sort(byRoll),
    });
  } catch (e) {
    handleError(e, res, next);
  }
});

// Save marks for one subject. Blank marks remove that student's mark.
// POST /api/results/sheet  { examId, subjectId, records: [{ studentId, marks }] }
router.post('/sheet', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const { examId, subjectId, records } = req.body;
    const exam = await Exam.findById(examId);
    if (!exam || !subjectId || !Array.isArray(records))
      return res.status(400).json({ message: 'examId, subjectId and records are required' });

    if (!(await canTeachSubject(req.user, exam.class, subjectId)))
      return res.status(403).json({ message: 'You do not teach this subject in this class' });
    const valid = new Set((await Student.find({ class: exam.class }).select('_id')).map((s) => String(s._id)));
    const ops = [];
    for (const r of records) {
      if (!valid.has(String(r.studentId)))
        return res.status(400).json({ message: 'A student does not belong to this exam\'s class' });
      if (r.marks === '' || r.marks === null || r.marks === undefined) {
        ops.push({ deleteOne: { filter: { exam: exam._id, student: r.studentId, subject: subjectId } } });
        continue;
      }
      const m = Number(r.marks);
      if (!Number.isFinite(m) || m < 0 || m > exam.totalMarks)
        return res.status(400).json({ message: `Marks must be between 0 and ${exam.totalMarks}` });
      ops.push({
        updateOne: {
          filter: { exam: exam._id, student: r.studentId, subject: subjectId },
          update: { $set: { marks: m, enteredBy: req.user.id } },
          upsert: true,
        },
      });
    }
    if (ops.length) await Result.bulkWrite(ops);
    res.json({ message: 'Marks saved', count: ops.length });
  } catch (e) {
    handleError(e, res, next);
  }
});

// Class summary for an exam: totals, percentage, grade, rank
// GET /api/results/summary?exam=<id>
router.get('/summary', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.query.exam);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    if (!(await canAccessClass(req.user, exam.class))) return res.status(403).json({ message: 'You do not teach this class' });
    res.json({
      exam: { id: exam._id, name: exam.name, totalMarks: exam.totalMarks, date: exam.date },
      students: await summarizeExam(exam),
    });
  } catch (e) {
    handleError(e, res, next);
  }
});

// Student: own report cards. Parent: each child's report cards.
// GET /api/results/my
router.get('/my', authorize('student', 'parent'), async (req, res, next) => {
  try {
    const filter = req.user.role === 'student' ? { user: req.user.id } : { parent: req.user.id };
    const students = await Student.find(filter).populate('user', 'name').populate('class', 'name section');
    const out = [];
    for (const s of students) {
      const exams = await Exam.find({ class: s.class._id }).sort({ createdAt: -1 });
      const cards = [];
      for (const exam of exams) {
        const card = await buildReportCard(exam, s);
        if (card.rows.length) cards.push(card);
      }
      out.push({ studentId: s._id, name: s.user?.name || '', className: classLabel(s.class), cards });
    }
    res.json(out);
  } catch (e) {
    handleError(e, res, next);
  }
});

// Downloadable PDF report card
// GET /api/results/report-card/pdf?exam=<id>&student=<id>
router.get('/report-card/pdf', async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.query.exam);
    const student = await Student.findById(req.query.student)
      .populate('user', 'name')
      .populate('class', 'name section');
    if (!exam || !student) return res.status(404).json({ message: 'Exam or student not found' });
    if (!(await canView(req.user, student))) return res.status(403).json({ message: 'Access denied' });
    if (idOf(student.class) !== idOf(exam.class))
      return res.status(400).json({ message: 'This student is not in the exam\'s class' });

    const card = await buildReportCard(exam, student);
    if (!card.rows.length) return res.status(404).json({ message: 'No marks entered for this student yet' });

    const safe = (t) => String(t).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="report-card-${safe(student.user?.name)}-${safe(exam.name)}.pdf"`
    );
    writeReportCardPdf(res, {
      card,
      studentName: student.user?.name || '',
      rollNo: student.rollNo,
      className: classLabel(student.class),
    });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
