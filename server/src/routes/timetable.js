const router = require('express').Router();
const Entry = require('../models/TimetableEntry');
const { DAYS } = require('../models/TimetableEntry');
const Class = require('../models/Class');
const Subject = require('../models/Subject');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');

router.use(authenticate);

const populate = (q) =>
  q.populate('class', 'name section').populate('subject', 'name code').populate('teacher', 'name');

const sortEntries = (a, b) =>
  DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.startTime.localeCompare(b.startTime);

const classLabel = (c) => (c ? `${c.name}${c.section ? ' - ' + c.section : ''}` : 'a class');

// Returns an error message if the slot overlaps another slot for the same class or same teacher
async function findConflict({ cls, teacher, day, startTime, endTime }, excludeId) {
  const base = { day, startTime: { $lt: endTime }, endTime: { $gt: startTime } };
  if (excludeId) base._id = { $ne: excludeId };

  const classClash = await Entry.findOne({ ...base, class: cls }).populate('subject', 'name');
  if (classClash)
    return `This class already has ${classClash.subject?.name || 'a lesson'} at ${classClash.startTime}-${classClash.endTime} on ${day}`;

  const teacherClash = await Entry.findOne({ ...base, teacher }).populate('class', 'name section');
  if (teacherClash)
    return `This teacher is already teaching ${classLabel(teacherClash.class)} at ${teacherClash.startTime}-${teacherClash.endTime} on ${day}`;

  return null;
}

// Validates and normalises the request body. Returns { data } or { error }.
async function readBody(body) {
  const { classId, day, startTime, endTime, subjectId, teacherId, room } = body;
  if (!classId || !day || !startTime || !endTime || !subjectId || !teacherId)
    return { error: 'Class, day, times, subject and teacher are required' };
  if (!DAYS.includes(day)) return { error: 'Invalid day' };
  if (endTime <= startTime) return { error: 'End time must be after start time' };
  if (!(await Class.exists({ _id: classId }))) return { error: 'Class not found' };
  if (!(await Subject.exists({ _id: subjectId }))) return { error: 'Subject not found' };
  if (!(await Teacher.exists({ user: teacherId }))) return { error: 'Teacher not found' };
  return { data: { class: classId, day, startTime, endTime, subject: subjectId, teacher: teacherId, room } };
}

// The logged-in user's own timetable (teacher: their lessons, student: their class, parent: children's classes)
router.get('/my', async (req, res, next) => {
  try {
    const { role, id } = req.user;
    let filter = null;
    if (role === 'teacher') filter = { teacher: id };
    else if (role === 'student') {
      const s = await Student.findOne({ user: id });
      if (s) filter = { class: s.class };
    } else if (role === 'parent') {
      const kids = await Student.find({ parent: id });
      if (kids.length) filter = { class: { $in: kids.map((k) => k.class) } };
    } else {
      filter = {};
    }
    if (!filter) return res.json([]);
    const entries = await populate(Entry.find(filter));
    res.json(entries.sort(sortEntries));
  } catch (e) {
    handleError(e, res, next);
  }
});

// One class's timetable: ?class=<id>
router.get('/', async (req, res, next) => {
  try {
    const classId = req.query.class;
    if (!classId) return res.status(400).json({ message: 'class query parameter required' });
    const { role, id } = req.user;
    if (role === 'student') {
      const s = await Student.findOne({ user: id });
      if (!s || String(s.class) !== classId) return res.status(403).json({ message: 'Access denied' });
    }
    if (role === 'parent' && !(await Student.exists({ parent: id, class: classId })))
      return res.status(403).json({ message: 'Access denied' });

    const entries = await populate(Entry.find({ class: classId }));
    res.json(entries.sort(sortEntries));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.post('/', authorize('admin'), async (req, res, next) => {
  try {
    const r = await readBody(req.body);
    if (r.error) return res.status(400).json({ message: r.error });
    const conflict = await findConflict({ cls: r.data.class, ...r.data });
    if (conflict) return res.status(409).json({ message: conflict });
    const entry = await Entry.create(r.data);
    res.status(201).json(await populate(Entry.findById(entry._id)));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.put('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const r = await readBody(req.body);
    if (r.error) return res.status(400).json({ message: r.error });
    const conflict = await findConflict({ cls: r.data.class, ...r.data }, req.params.id);
    if (conflict) return res.status(409).json({ message: conflict });
    const updated = await Entry.findByIdAndUpdate(req.params.id, r.data, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ message: 'Slot not found' });
    res.json(await populate(Entry.findById(updated._id)));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    await Entry.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
