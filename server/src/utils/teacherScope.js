const Entry = require('../models/TimetableEntry');
const Class = require('../models/Class');

// What a teacher is allowed to touch, derived from the timetable and class-teacher assignments:
//  - classIds: classes they teach (any subject) or are class teacher of
//  - taught:   classId -> Set of subjectIds they teach in that class
async function teacherScope(userId) {
  const entries = await Entry.find({ teacher: userId }).select('class subject');
  const taught = {};
  entries.forEach((e) => {
    const c = String(e.class);
    (taught[c] ||= new Set()).add(String(e.subject));
  });
  const own = await Class.find({ classTeacher: userId }).select('_id');
  const classIds = new Set([...Object.keys(taught), ...own.map((c) => String(c._id))]);
  return { classIds, taught };
}

// Admin: always. Teacher: only their classes. Everyone else: no.
async function canAccessClass(user, classId) {
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  return (await teacherScope(user.id)).classIds.has(String(classId));
}

// Admin: always. Teacher: only subjects they teach in that class (per timetable).
async function canTeachSubject(user, classId, subjectId) {
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  const scope = await teacherScope(user.id);
  return !!scope.taught[String(classId)]?.has(String(subjectId));
}

module.exports = { teacherScope, canAccessClass, canTeachSubject };
