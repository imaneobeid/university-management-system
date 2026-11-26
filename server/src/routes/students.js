const router = require('express').Router();
const User = require('../models/User');
const Student = require('../models/Student');
const Class = require('../models/Class');
const Attendance = require('../models/Attendance');
const Result = require('../models/Result');
const FeeRecord = require('../models/FeeRecord');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');
const { teacherScope } = require('../utils/teacherScope');
const prepareUserUpdate = require('../utils/prepareUserUpdate');

router.use(authenticate);

const populate = (q) =>
  q.populate('user', 'name email').populate('class', 'name section').populate('parent', 'name email');

// Admin and teachers can list students, optionally ?class=<classId>
router.get('/', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const filter = req.query.class ? { class: req.query.class } : {};
    if (req.user.role === 'teacher') {
      const scope = await teacherScope(req.user.id);
      if (req.query.class && !scope.classIds.has(String(req.query.class)))
        return res.status(403).json({ message: 'You do not teach this class' });
      if (!req.query.class) filter.class = { $in: [...scope.classIds] };
    }
    res.json(await populate(Student.find(filter)).sort({ rollNo: 1 }));
  } catch (e) {
    handleError(e, res, next);
  }
});

// Creates the login account AND the student profile together
router.post('/', authorize('admin'), async (req, res, next) => {
  let user;
  try {
    const { name, email, password, rollNo, classId, parentId } = req.body;
    if (!(await Class.exists({ _id: classId })))
      return res.status(400).json({ message: 'Please choose a valid class' });
    if (parentId) {
      const parent = await User.findById(parentId);
      if (!parent || parent.role !== 'parent')
        return res.status(400).json({ message: 'Selected parent is not a parent account' });
    }
    user = await User.create({ name, email, password, role: 'student' });
    const student = await Student.create({
      user: user._id,
      rollNo,
      class: classId,
      parent: parentId || null,
    });
    res.status(201).json(await populate(Student.findById(student._id)));
  } catch (e) {
    if (user) await User.findByIdAndDelete(user._id); // roll back
    handleError(e, res, next);
  }
});

router.put('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const { name, email, password, rollNo, classId, parentId } = req.body;
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });

    const newClass = classId || student.class;
    if (classId && !(await Class.exists({ _id: classId })))
      return res.status(400).json({ message: 'Please choose a valid class' });
    if (parentId) {
      const parent = await User.findById(parentId);
      if (!parent || parent.role !== 'parent')
        return res.status(400).json({ message: 'Selected parent is not a parent account' });
    }
    const newRoll = rollNo || student.rollNo;
    const clash = await Student.exists({ class: newClass, rollNo: newRoll, _id: { $ne: student._id } });
    if (clash) return res.status(409).json({ message: 'That roll number is already used in this class' });

    const r = await prepareUserUpdate(student.user, { name, email, password });
    if (r.error) return res.status(r.status).json({ message: r.error });

    await r.user.save();
    student.rollNo = newRoll;
    student.class = newClass;
    student.parent = parentId || null;
    await student.save();
    res.json(await populate(Student.findById(student._id)));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    await Attendance.deleteMany({ student: student._id });
    await Result.deleteMany({ student: student._id });
    await FeeRecord.deleteMany({ student: student._id });
    await User.findByIdAndDelete(student.user);
    await student.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
