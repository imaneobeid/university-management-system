const router = require('express').Router();
const Class = require('../models/Class');
const Student = require('../models/Student');
const Entry = require('../models/TimetableEntry');
const Exam = require('../models/Exam');
const Result = require('../models/Result');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');
const { teacherScope } = require('../utils/teacherScope');

router.use(authenticate);

// Admin and teachers can list classes (with student counts)
router.get('/', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'teacher') filter._id = { $in: [...(await teacherScope(req.user.id)).classIds] };
    const classes = await Class.find(filter).populate('classTeacher', 'name').sort({ name: 1, section: 1 });
    const counts = await Student.aggregate([{ $group: { _id: '$class', n: { $sum: 1 } } }]);
    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json(classes.map((c) => ({ ...c.toObject(), studentCount: countMap[String(c._id)] || 0 })));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.post('/', authorize('admin'), async (req, res, next) => {
  try {
    const { name, section, classTeacher } = req.body;
    const created = await Class.create({ name, section, classTeacher: classTeacher || null });
    res.status(201).json(created);
  } catch (e) {
    handleError(e, res, next);
  }
});

router.put('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const { name, section, classTeacher } = req.body;
    const updated = await Class.findByIdAndUpdate(
      req.params.id,
      { name, section, classTeacher: classTeacher || null },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Class not found' });
    res.json(updated);
  } catch (e) {
    handleError(e, res, next);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    if (await Student.exists({ class: req.params.id }))
      return res.status(409).json({ message: 'Class still has students. Move or delete them first.' });
    await Entry.deleteMany({ class: req.params.id });
    const exams = await Exam.find({ class: req.params.id }).select('_id');
    await Result.deleteMany({ exam: { $in: exams.map((e) => e._id) } });
    await Exam.deleteMany({ class: req.params.id });
    await Class.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
