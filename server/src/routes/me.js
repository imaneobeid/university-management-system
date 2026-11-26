const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { teacherScope } = require('../utils/teacherScope');
const handleError = require('../utils/handleError');

router.use(authenticate);

// A teacher's classes and the subjects they teach in each (used to filter the marks-entry page)
// GET /api/me/scope
router.get('/scope', authorize('teacher'), async (req, res, next) => {
  try {
    const scope = await teacherScope(req.user.id);
    const subjectsByClass = {};
    for (const [classId, set] of Object.entries(scope.taught)) subjectsByClass[classId] = [...set];
    res.json({ classes: [...scope.classIds], subjectsByClass });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
