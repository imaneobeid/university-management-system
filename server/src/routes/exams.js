const router = require('express').Router();
const Exam = require('../models/Exam');
const Result = require('../models/Result');
const Class = require('../models/Class');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');
const { teacherScope, canAccessClass } = require('../utils/teacherScope');

router.use(authenticate, authorize('admin', 'teacher'));

const populate = (q) => q.populate('class', 'name section');

router.get('/', async (req, res, next) => {
  try {
    const filter = req.query.class ? { class: req.query.class } : {};
    if (req.user.role === 'teacher') {
      const scope = await teacherScope(req.user.id);
      if (req.query.class && !scope.classIds.has(String(req.query.class)))
        return res.status(403).json({ message: 'You do not teach this class' });
      if (!req.query.class) filter.class = { $in: [...scope.classIds] };
    }
    res.json(await populate(Exam.find(filter)).sort({ createdAt: -1 }));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, classId, totalMarks, date } = req.body;
    if (!(await canAccessClass(req.user, classId))) return res.status(403).json({ message: 'You do not teach this class' });
    if (!(await Class.exists({ _id: classId }))) return res.status(400).json({ message: 'Please choose a valid class' });
    const exam = await Exam.create({ name, class: classId, totalMarks: totalMarks || 100, date: date || '' });
    res.status(201).json(await populate(Exam.findById(exam._id)));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { name, totalMarks, date } = req.body;
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    if (!(await canAccessClass(req.user, exam.class))) return res.status(403).json({ message: 'You do not teach this class' });
    if (totalMarks && (await Result.exists({ exam: exam._id, marks: { $gt: Number(totalMarks) } })))
      return res.status(409).json({ message: 'Some entered marks are higher than this total. Fix those first.' });
    if (name) exam.name = name;
    if (totalMarks) exam.totalMarks = totalMarks;
    if (date !== undefined) exam.date = date;
    await exam.save();
    res.json(await populate(Exam.findById(exam._id)));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    if (!(await canAccessClass(req.user, exam.class))) return res.status(403).json({ message: 'You do not teach this class' });
    await Result.deleteMany({ exam: exam._id });
    await exam.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
