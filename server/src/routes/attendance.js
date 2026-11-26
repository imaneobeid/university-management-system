const router = require('express').Router();
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');
const summarize = require('../utils/attendanceSummary');
const { canAccessClass } = require('../utils/teacherScope');

router.use(authenticate);

const STATUSES = ['present', 'absent', 'late'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const todayStr = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const byRoll = (a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true });
const monthRange = (month) => ({ $gte: `${month}-01`, $lte: `${month}-31` });

// Roll call sheet: every student of a class with their status on a date
// GET /api/attendance?class=<id>&date=YYYY-MM-DD
router.get('/', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const { class: classId, date } = req.query;
    if (!classId || !DATE_RE.test(date || ''))
      return res.status(400).json({ message: 'class and date (YYYY-MM-DD) are required' });
    if (!(await canAccessClass(req.user, classId))) return res.status(403).json({ message: 'You do not teach this class' });

    const students = await Student.find({ class: classId }).populate('user', 'name');
    const records = await Attendance.find({ date, student: { $in: students.map((s) => s._id) } });
    const statusOf = Object.fromEntries(records.map((r) => [String(r.student), r.status]));

    res.json(
      students
        .map((s) => ({
          studentId: s._id,
          rollNo: s.rollNo,
          name: s.user?.name || '',
          status: statusOf[String(s._id)] || null,
        }))
        .sort(byRoll)
    );
  } catch (e) {
    handleError(e, res, next);
  }
});

// Save (or overwrite) a whole class's attendance for a day
// POST /api/attendance/mark  { classId, date, records: [{ studentId, status }] }
router.post('/mark', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const { classId, date, records } = req.body;
    if (!classId || !DATE_RE.test(date || '') || !Array.isArray(records) || records.length === 0)
      return res.status(400).json({ message: 'classId, date and records are required' });
    if (date > todayStr()) return res.status(400).json({ message: 'You cannot mark attendance for a future date' });
    if (!(await canAccessClass(req.user, classId))) return res.status(403).json({ message: 'You do not teach this class' });

    const valid = new Set((await Student.find({ class: classId }).select('_id')).map((s) => String(s._id)));
    const ops = [];
    for (const r of records) {
      if (!valid.has(String(r.studentId)))
        return res.status(400).json({ message: 'A student does not belong to this class' });
      if (!STATUSES.includes(r.status)) return res.status(400).json({ message: 'Invalid status' });
      ops.push({
        updateOne: {
          filter: { student: r.studentId, date },
          update: { $set: { class: classId, status: r.status, markedBy: req.user.id } },
          upsert: true,
        },
      });
    }
    await Attendance.bulkWrite(ops);
    res.json({ message: 'Attendance saved', count: ops.length });
  } catch (e) {
    handleError(e, res, next);
  }
});

// Monthly report for a class
// GET /api/attendance/report?class=<id>&month=YYYY-MM
router.get('/report', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const { class: classId, month } = req.query;
    if (!classId || !MONTH_RE.test(month || ''))
      return res.status(400).json({ message: 'class and month (YYYY-MM) are required' });
    if (!(await canAccessClass(req.user, classId))) return res.status(403).json({ message: 'You do not teach this class' });

    const students = await Student.find({ class: classId }).populate('user', 'name');
    const records = await Attendance.find({
      student: { $in: students.map((s) => s._id) },
      date: monthRange(month),
    });

    const byStudent = {};
    records.forEach((r) => (byStudent[String(r.student)] ||= []).push(r));

    res.json({
      month,
      daysMarked: new Set(records.map((r) => r.date)).size,
      students: students
        .map((s) => ({
          studentId: s._id,
          rollNo: s.rollNo,
          name: s.user?.name || '',
          ...summarize(byStudent[String(s._id)] || []),
        }))
        .sort(byRoll),
    });
  } catch (e) {
    handleError(e, res, next);
  }
});

// Student: their own attendance. Parent: all their children's.
// GET /api/attendance/my?month=YYYY-MM
router.get('/my', authorize('student', 'parent'), async (req, res, next) => {
  try {
    const { month } = req.query;
    if (!MONTH_RE.test(month || '')) return res.status(400).json({ message: 'month (YYYY-MM) is required' });

    const filter = req.user.role === 'student' ? { user: req.user.id } : { parent: req.user.id };
    const students = await Student.find(filter).populate('user', 'name').populate('class', 'name section');
    const records = await Attendance.find({
      student: { $in: students.map((s) => s._id) },
      date: monthRange(month),
    }).sort({ date: 1 });

    res.json(
      students.map((s) => {
        const mine = records.filter((r) => String(r.student) === String(s._id));
        return {
          studentId: s._id,
          name: s.user?.name || '',
          className: s.class ? `${s.class.name}${s.class.section ? ' - ' + s.class.section : ''}` : '',
          summary: summarize(mine),
          records: mine.map((r) => ({ date: r.date, status: r.status })),
        };
      })
    );
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
