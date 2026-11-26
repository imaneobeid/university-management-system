const router = require('express').Router();
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Class = require('../models/Class');
const Subject = require('../models/Subject');
const Attendance = require('../models/Attendance');
const FeeRecord = require('../models/FeeRecord');
const Exam = require('../models/Exam');
const Entry = require('../models/TimetableEntry');
const { authenticate } = require('../middleware/auth');
const handleError = require('../utils/handleError');
const { buildReportCard } = require('../utils/reportCard');
const summarize = require('../utils/attendanceSummary');

router.use(authenticate);

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function todayInfo() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return { date, month: date.slice(0, 7), day: DAY_NAMES[d.getDay()] };
}

const classLabel = (c) => (c ? `${c.name}${c.section ? ' - ' + c.section : ''}` : '');
const sum = (list) => list.reduce((t, f) => t + f.amount, 0);

const lessonShape = (e) => ({
  id: e._id,
  startTime: e.startTime,
  endTime: e.endTime,
  subject: e.subject?.name || '',
  className: classLabel(e.class),
  teacher: e.teacher?.name || '',
  room: e.room,
});
const byTime = (a, b) => a.startTime.localeCompare(b.startTime);

// GET /api/dashboard  -> data depends on the logged-in user's role
router.get('/', async (req, res, next) => {
  try {
    const { role, id } = req.user;
    const { date, month, day } = todayInfo();

    if (role === 'admin') {
      const [students, teachers, classes, subjects] = await Promise.all([
        Student.countDocuments(),
        Teacher.countDocuments(),
        Class.countDocuments(),
        Subject.countDocuments(),
      ]);
      const monthFees = await FeeRecord.find({ month });
      const billed = sum(monthFees);
      const collected = sum(monthFees.filter((f) => f.status === 'paid'));
      const overdue = await FeeRecord.countDocuments({ status: 'unpaid', dueDate: { $lt: date } });

      const att = await Attendance.aggregate([{ $match: { date } }, { $group: { _id: '$status', n: { $sum: 1 } } }]);
      const attendanceToday = { present: 0, absent: 0, late: 0 };
      att.forEach((a) => (attendanceToday[a._id] = a.n));

      return res.json({
        role,
        counts: { students, teachers, classes, subjects },
        fees: { month, billed, collected, outstanding: billed - collected, overdue },
        attendanceToday: { date, ...attendanceToday, marked: attendanceToday.present + attendanceToday.absent + attendanceToday.late },
      });
    }

    if (role === 'teacher') {
      const lessons = await Entry.find({ teacher: id, day })
        .populate('class', 'name section')
        .populate('subject', 'name');
      const mine = await Class.find({ classTeacher: id });
      return res.json({
        role,
        today: { day, lessons: lessons.map(lessonShape).sort(byTime) },
        classTeacherOf: mine.map(classLabel),
      });
    }

    // student / parent
    const filter = role === 'student' ? { user: id } : { parent: id };
    const students = await Student.find(filter).populate('user', 'name').populate('class', 'name section');
    const children = [];
    for (const s of students) {
      const lessons = await Entry.find({ class: s.class._id, day })
        .populate('subject', 'name')
        .populate('teacher', 'name');

      const recs = await Attendance.find({
        student: s._id,
        date: { $gte: `${month}-01`, $lte: `${month}-31` },
      });

      let latestResult = null;
      const exams = await Exam.find({ class: s.class._id }).sort({ createdAt: -1 });
      for (const ex of exams) {
        const card = await buildReportCard(ex, s);
        if (card.rows.length) {
          latestResult = {
            examName: ex.name,
            percentage: card.percentage,
            grade: card.grade,
            rank: card.rank,
            rankedOf: card.rankedOf,
          };
          break;
        }
      }

      const unpaid = await FeeRecord.find({ student: s._id, status: 'unpaid' });
      children.push({
        studentId: s._id,
        name: s.user?.name || '',
        className: classLabel(s.class),
        today: { day, lessons: lessons.map(lessonShape).sort(byTime) },
        attendance: { month, ...summarize(recs) },
        latestResult,
        fees: { outstanding: sum(unpaid), overdue: unpaid.filter((f) => f.dueDate < date).length },
      });
    }
    res.json({ role, children });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
