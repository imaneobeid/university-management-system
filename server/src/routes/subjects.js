const router = require('express').Router();
const Subject = require('../models/Subject');
const Entry = require('../models/TimetableEntry');
const Result = require('../models/Result');
const { authenticate, authorize } = require('../middleware/auth');
const handleError = require('../utils/handleError');

router.use(authenticate);

router.get('/', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    res.json(await Subject.find().sort({ name: 1 }));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.post('/', authorize('admin'), async (req, res, next) => {
  try {
    const { name, code } = req.body;
    res.status(201).json(await Subject.create({ name, code }));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.put('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const { name, code } = req.body;
    const updated = await Subject.findByIdAndUpdate(
      req.params.id,
      { name, code },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Subject not found' });
    res.json(updated);
  } catch (e) {
    handleError(e, res, next);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    if (await Entry.exists({ subject: req.params.id }))
      return res.status(409).json({ message: 'Subject is used in a timetable. Remove those slots first.' });
    if (await Result.exists({ subject: req.params.id }))
      return res.status(409).json({ message: 'Subject has exam marks entered. Remove those first.' });
    await Subject.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
