const router = require('express').Router();
const User = require('../models/User');
const Teacher = require('../models/Teacher');
const Class = require('../models/Class');
const Entry = require('../models/TimetableEntry');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');
const prepareUserUpdate = require('../utils/prepareUserUpdate');

router.use(authenticate, authorize('admin'));

router.get('/', async (req, res, next) => {
  try {
    res.json(await Teacher.find().populate('user', 'name email').sort({ createdAt: 1 }));
  } catch (e) {
    handleError(e, res, next);
  }
});

// Creates the login account AND the teacher profile together
router.post('/', async (req, res, next) => {
  let user;
  try {
    const { name, email, password, subject, phone } = req.body;
    user = await User.create({ name, email, password, role: 'teacher' });
    const teacher = await Teacher.create({ user: user._id, subject, phone });
    res.status(201).json(await teacher.populate('user', 'name email'));
  } catch (e) {
    if (user) await User.findByIdAndDelete(user._id); // roll back
    handleError(e, res, next);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { name, email, password, subject, phone } = req.body;
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found' });

    const r = await prepareUserUpdate(teacher.user, { name, email, password });
    if (r.error) return res.status(r.status).json({ message: r.error });

    await r.user.save();
    if (subject !== undefined) teacher.subject = subject;
    if (phone !== undefined) teacher.phone = phone;
    await teacher.save();
    res.json(await teacher.populate('user', 'name email'));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found' });
    await Class.updateMany({ classTeacher: teacher.user }, { classTeacher: null });
    await Entry.deleteMany({ teacher: teacher.user });
    await User.findByIdAndDelete(teacher.user);
    await teacher.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
