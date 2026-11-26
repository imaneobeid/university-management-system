const router = require('express').Router();
const User = require('../models/User');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Class = require('../models/Class');
const Attendance = require('../models/Attendance');
const Result = require('../models/Result');
const FeeRecord = require('../models/FeeRecord');
const Entry = require('../models/TimetableEntry');
const { authenticate, authorize } = require('../middleware/auth');
const prepareUserUpdate = require('../utils/prepareUserUpdate');

router.use(authenticate, authorize('admin'));

router.get('/', async (req, res, next) => {
  try {
    res.json(await User.find().sort({ createdAt: 1 }));
  } catch (e) {
    next(e);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (!['admin', 'parent'].includes(role))
      return res.status(400).json({ message: 'Create teachers and students on their own pages. Here you can add admins and parents.' });
    const user = await User.create({ name, email, password, role });
    res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Email already exists' });
    if (e.name === 'ValidationError') return res.status(400).json({ message: e.message });
    next(e);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    const current = await User.findById(req.params.id).select('role');
    if (!current) return res.status(404).json({ message: 'User not found' });

    const changingRole = role && role !== current.role;
    if (changingRole) {
      if (['student', 'teacher'].includes(current.role) || ['student', 'teacher'].includes(role))
        return res.status(400).json({ message: 'Student and teacher accounts are managed on their own pages' });
      if (!['admin', 'parent'].includes(role)) return res.status(400).json({ message: 'Invalid role' });
      if (req.params.id === req.user.id) return res.status(400).json({ message: 'You cannot change your own role' });
    }

    const r = await prepareUserUpdate(req.params.id, { name, email, password });
    if (r.error) return res.status(r.status).json({ message: r.error });
    if (changingRole) {
      r.user.role = role;
      await Student.updateMany({ parent: req.params.id }, { parent: null }); // no longer a parent
    }
    await r.user.save();
    res.json({ id: r.user.id, name: r.user.name, email: r.user.email, role: r.user.role });
  } catch (e) {
    if (e.name === 'ValidationError') return res.status(400).json({ message: e.message });
    next(e);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user.id)
      return res.status(400).json({ message: 'You cannot delete your own account' });
    const st = await Student.findOne({ user: req.params.id });
    if (st) {
      await Attendance.deleteMany({ student: st._id });
      await Result.deleteMany({ student: st._id });
      await FeeRecord.deleteMany({ student: st._id });
      await st.deleteOne();
    }
    await Teacher.deleteOne({ user: req.params.id });
    await Class.updateMany({ classTeacher: req.params.id }, { classTeacher: null });
    await Entry.deleteMany({ teacher: req.params.id });
    await Student.updateMany({ parent: req.params.id }, { parent: null });
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
