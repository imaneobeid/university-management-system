// Fills the database with demo data so every page has something to show.
// Safe to run more than once: it never overwrites or duplicates existing records.
//   npm run seed:demo
//   node scripts/seedDemo.js --reset-timetable    (replace the demo classes' timetables with the demo plan)
require('dotenv').config();
const mongoose = require('mongoose');
const crypto = require('crypto');
const User = require('../src/models/User');
const Class = require('../src/models/Class');
const Subject = require('../src/models/Subject');
const Teacher = require('../src/models/Teacher');
const Student = require('../src/models/Student');
const Entry = require('../src/models/TimetableEntry');
const Attendance = require('../src/models/Attendance');
const Exam = require('../src/models/Exam');
const Result = require('../src/models/Result');
const FeeRecord = require('../src/models/FeeRecord');

const pad = (n) => String(n).padStart(2, '0');
const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Each class has its own two teachers (so no teacher is ever double-booked) and four students.
// teachers[0] teaches Mathematics, Science, Computer Science; teachers[1] teaches English, History.
const CLASSES = [
  {
    name: 'Grade 5', section: 'A', rotate: 0,
    teachers: [['Mr. Karim', 'teacher@school.com'], ['Ms. Lina', 'lina@school.com']],
    students: [['Omar Khalil', 'omar@school.com', '11'], ['Layla Haddad', 'layla@school.com', '12'], ['Yusuf Nasser', 'yusuf@school.com', '13'], ['Maya Saad', 'maya@school.com', '14']],
  },
  {
    name: 'Grade 6', section: 'B', rotate: 2,
    teachers: [['Ms. Rima', 'rima@school.com'], ['Mr. Sami', 'sami@school.com']],
    students: [['Noor Azar', 'noor@school.com', '21'], ['Adam Daher', 'adam@school.com', '22'], ['Hana Mourad', 'hana@school.com', '23'], ['Ziad Farah', 'ziad@school.com', '24']],
  },
  {
    name: 'Grade 7', section: 'A', rotate: 4,
    teachers: [['Ms. Dana', 'dana@school.com'], ['Mr. Walid', 'walid@school.com']],
    students: [['Rami Salem', 'rami@school.com', '31'], ['Tala Najjar', 'tala@school.com', '32'], ['Jad Karam', 'jad@school.com', '33'], ['Dina Hamdan', 'dina@school.com', '34']],
  },
];

// A different plan every day (some days are shorter). Each class gets this plan rotated by a few days.
const PERIOD = { 1: ['08:00', '09:00'], 2: ['09:00', '10:00'], 3: ['10:15', '11:15'], 4: ['11:15', '12:15'] };
const ROOM = { Mathematics: '101', English: '102', Science: 'Science Lab', History: '103', 'Computer Science': 'Computer Lab' };
const FIRST_TEACHER_SUBJECTS = ['Mathematics', 'Science', 'Computer Science'];
const BASE_WEEK = {
  Monday: [[1, 'Mathematics'], [2, 'English'], [3, 'Science'], [4, 'History']],
  Tuesday: [[1, 'English'], [2, 'Science'], [3, 'Computer Science'], [4, 'Mathematics']],
  Wednesday: [[1, 'Science'], [2, 'History'], [3, 'Mathematics'], [4, 'English']],
  Thursday: [[1, 'History'], [2, 'Mathematics'], [3, 'English'], [4, 'Science']],
  Friday: [[1, 'Computer Science'], [2, 'English'], [3, 'Mathematics']],
  Saturday: [[1, 'English'], [2, 'History']],
};

async function ensureUser(name, email, password, role) {
  return (await User.findOne({ email })) || (await User.create({ name, email, password, role }));
}

async function ensureTeacher(name, email, subject) {
  const user = await ensureUser(name, email, 'Teacher@123', 'teacher');
  const profile = (await Teacher.findOne({ user: user._id })) || (await Teacher.create({ user: user._id, subject }));
  return { user, profile };
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const today = new Date();
  const resetTimetable = process.argv.includes('--reset-timetable');

  const subjects = {};
  for (const name of Object.keys(ROOM)) {
    subjects[name] = await Subject.findOneAndUpdate({ name }, { $setOnInsert: { name } }, { upsert: true, new: true });
  }

  const parent = await ensureUser('Ahmad Haddad', 'parent@school.com', 'Parent@123', 'parent');

  // last month (due date passed; every other student paid) and this month (due in a week)
  const lastMonthDue = dateStr(new Date(today.getFullYear(), today.getMonth() - 1, 10));
  const feePlans = [
    { month: lastMonthDue.slice(0, 7), dueDate: lastMonthDue, paidEvery2nd: true },
    { month: dateStr(today).slice(0, 7), dueDate: dateStr(addDays(today, 7)), paidEvery2nd: false },
  ];

  // The last 10 school days (Mon-Fri) up to today
  const schoolDays = [];
  for (let d = new Date(today); schoolDays.length < 10; d = addDays(d, -1)) if (d.getDay() >= 1 && d.getDay() <= 5) schoolDays.push(dateStr(d));

  const classStudents = []; // students of each demo class, in the same order as CLASSES

  for (const def of CLASSES) {
    const t1 = await ensureTeacher(def.teachers[0][0], def.teachers[0][1], 'Mathematics');
    const t2 = await ensureTeacher(def.teachers[1][0], def.teachers[1][1], 'English');

    // Class
    let cls = await Class.findOne({ name: def.name, section: def.section });
    if (!cls) cls = await Class.create({ name: def.name, section: def.section, classTeacher: t1.user._id });
    else if (!cls.classTeacher) {
      cls.classTeacher = t1.user._id;
      await cls.save();
    }

    // Students
    for (const [name, email, rollNo] of def.students) {
      const user = await ensureUser(name, email, 'Student@123', 'student');
      if (!(await Student.findOne({ user: user._id }))) {
        try {
          await Student.create({ user: user._id, rollNo, class: cls._id });
        } catch (e) {
          console.log(`  skipped ${name}: ${e.code === 11000 ? 'roll number ' + rollNo + ' already used in ' + def.name : e.message}`);
        }
      }
    }
    // everyone in the class, including students you created by hand
    const students = (await Student.find({ class: cls._id }).populate('user', 'name')).sort((a, b) =>
      a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true })
    );
    classStudents.push(students);

    // Timetable. A timetable that is identical every day (like the first demo version) is replaced automatically;
    // use --reset-timetable to replace it whatever it looks like.
    if (resetTimetable) await Entry.deleteMany({ class: cls._id });
    else {
      const existing = await Entry.find({ class: cls._id });
      const byDay = {};
      existing.forEach((e) => (byDay[e.day] ||= []).push(`${e.startTime}-${e.endTime}-${e.subject}-${e.teacher}`));
      const plans = Object.values(byDay).map((list) => list.sort().join('|'));
      if (plans.length >= 2 && new Set(plans).size === 1) {
        await Entry.deleteMany({ class: cls._id });
        console.log(`  replaced the repeated timetable of ${def.name} - ${def.section} with a different plan for each day`);
      }
    }
    const dayNames = Object.keys(BASE_WEEK);
    for (const [i, day] of dayNames.entries()) {
      for (const [period, subject] of BASE_WEEK[dayNames[(i + def.rotate) % dayNames.length]]) {
        const [startTime, endTime] = PERIOD[period];
        const teacher = FIRST_TEACHER_SUBJECTS.includes(subject) ? t1 : t2;
        const overlap = { day, startTime: { $lt: endTime }, endTime: { $gt: startTime } };
        const clash = await Entry.exists({ ...overlap, $or: [{ class: cls._id }, { teacher: teacher.user._id }] });
        if (!clash)
          await Entry.create({ class: cls._id, day, startTime, endTime, subject: subjects[subject]._id, teacher: teacher.user._id, room: ROOM[subject] });
      }
    }

    // Attendance (never overwrites existing marks)
    const ops = [];
    students.forEach((s, i) =>
      schoolDays.forEach((date, di) => {
        const status = (di + i) % 7 === 0 ? 'absent' : (di + i) % 5 === 0 ? 'late' : 'present';
        ops.push({
          updateOne: {
            filter: { student: s._id, date },
            update: { $setOnInsert: { student: s._id, date, class: cls._id, status, markedBy: t1.user._id } },
            upsert: true,
          },
        });
      })
    );
    if (ops.length) await Attendance.bulkWrite(ops);

    // Exam + results (marks vary by student and subject)
    let exam = await Exam.findOne({ name: 'Midterm', class: cls._id });
    if (!exam) exam = await Exam.create({ name: 'Midterm', class: cls._id, totalMarks: 100, date: dateStr(addDays(today, -7)) });
    const rops = [];
    students.forEach((s, i) =>
      Object.values(subjects).forEach((subj, si) =>
        rops.push({
          updateOne: {
            filter: { exam: exam._id, student: s._id, subject: subj._id },
            update: { $setOnInsert: { exam: exam._id, student: s._id, subject: subj._id, marks: 52 + ((i * 13 + si * 7 + def.rotate * 5 + 5) % 47), enteredBy: t1.user._id } },
            upsert: true,
          },
        })
      )
    );
    if (rops.length) await Result.bulkWrite(rops);

    // Fees: paid vouchers look like card payments made by the parent
    for (const plan of feePlans) {
      for (const [i, s] of students.entries()) {
        if (await FeeRecord.exists({ student: s._id, month: plan.month, title: 'Tuition fee' })) continue;
        const paid = plan.paidEvery2nd && i % 2 === 0;
        const fee = new FeeRecord({
          student: s._id, class: cls._id, month: plan.month, title: 'Tuition fee', amount: 250, dueDate: plan.dueDate,
          status: paid ? 'paid' : 'unpaid',
          paidDate: paid ? dateStr(addDays(today, -15)) : '',
          paymentMethod: paid ? 'card' : '',
          cardLast4: paid ? '4242' : '',
          transactionId: paid ? 'TXN-' + crypto.randomBytes(5).toString('hex').toUpperCase() : '',
          paidBy: paid ? parent._id : null,
        });
        fee.voucherNo = FeeRecord.makeVoucherNo(plan.month, fee._id);
        await fee.save();
      }
    }

    console.log(`  ${def.name} - ${def.section}: ${students.length} students, teachers ${def.teachers.map((t) => t[1]).join(', ')}`);
  }

  // Link the parent to one child in Grade 5 (Sara if you created her) and one in Grade 6,
  // so the parent dashboard shows two children from different classes (only if they have no parent yet)
  const g5 = classStudents[0];
  const sara = g5.find((s) => /sara/i.test(s.user?.name || '')) || g5[0];
  for (const child of [sara, classStudents[1][0]]) {
    if (child && !child.parent) {
      child.parent = parent._id;
      await child.save();
    }
  }

  console.log('\nDemo data ready.\n\nLogins');
  console.log('  admin    admin@school.com   / Admin@123');
  console.log('  teachers teacher@, lina@ (Grade 5), rima@, sami@ (Grade 6), dana@, walid@ (Grade 7) school.com / Teacher@123');
  console.log('  parent   parent@school.com  / Parent@123   (two children: one in Grade 5, one in Grade 6)');
  console.log('  students omar@, layla@, yusuf@, maya@ (Grade 5), noor@, adam@, hana@, ziad@ (Grade 6),');
  console.log('           rami@, tala@, jad@, dina@ (Grade 7) school.com / Student@123');
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
