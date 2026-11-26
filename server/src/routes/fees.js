const router = require('express').Router();
const FeeRecord = require('../models/FeeRecord');
const Student = require('../models/Student');
const Class = require('../models/Class');
const { authenticate, authorize } = require('../middleware/auth');
const crypto = require('crypto');
const handleError = require('../utils/handleError');
const writeFeeVoucherPdf = require('../utils/feeVoucherPdf');

router.use(authenticate);

const CURRENCY = process.env.CURRENCY || 'USD';
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const idOf = (v) => String(v?._id ?? v);
const classLabel = (c) => (c ? `${c.name}${c.section ? ' - ' + c.section : ''}` : '');
const todayStr = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const populate = (q) =>
  q
    .populate({ path: 'student', select: 'rollNo user parent', populate: { path: 'user', select: 'name' } })
    .populate('class', 'name section')
    .populate('paidBy', 'name');

const shape = (f) => ({
  id: f._id,
  voucherNo: f.voucherNo,
  studentId: idOf(f.student),
  rollNo: f.student?.rollNo || '',
  studentName: f.student?.user?.name || '',
  className: classLabel(f.class),
  month: f.month,
  title: f.title,
  amount: f.amount,
  dueDate: f.dueDate,
  status: f.status,
  paidDate: f.paidDate,
  paymentMethod: f.paymentMethod,
  cardLast4: f.cardLast4,
  transactionId: f.transactionId,
  paidByName: f.paidBy?.name || '',
  overdue: f.status === 'unpaid' && f.dueDate < todayStr(),
});

// ---------- Admin ----------

// GET /api/fees?class=&month=&status=
router.get('/', authorize('admin'), async (req, res, next) => {
  try {
    const { class: classId, month, status } = req.query;
    const filter = {};
    if (classId) filter.class = classId;
    if (month) filter.month = month;
    if (status) filter.status = status;
    const fees = await populate(FeeRecord.find(filter)).sort({ month: -1, createdAt: -1 });
    res.json(fees.map(shape));
  } catch (e) {
    handleError(e, res, next);
  }
});

// Create a voucher for every student in a class (skips ones that already exist)
// POST /api/fees/generate  { classId, month, title, amount, dueDate }
router.post('/generate', authorize('admin'), async (req, res, next) => {
  try {
    const { classId, month, title, amount, dueDate } = req.body;
    if (!(await Class.exists({ _id: classId }))) return res.status(400).json({ message: 'Please choose a valid class' });
    if (!MONTH_RE.test(month || '')) return res.status(400).json({ message: 'Month is required' });
    if (!title || !title.trim()) return res.status(400).json({ message: 'Fee title is required' });
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < 0) return res.status(400).json({ message: 'Amount must be a positive number' });
    if (!DATE_RE.test(dueDate || '')) return res.status(400).json({ message: 'Due date is required' });

    const students = await Student.find({ class: classId }).select('_id');
    if (students.length === 0) return res.status(400).json({ message: 'This class has no students yet' });

    const existing = await FeeRecord.find({
      student: { $in: students.map((s) => s._id) },
      month,
      title: title.trim(),
    }).select('student');
    const has = new Set(existing.map((f) => String(f.student)));

    const docs = students
      .filter((s) => !has.has(String(s._id)))
      .map((s) => {
        const d = new FeeRecord({ student: s._id, class: classId, month, title: title.trim(), amount: amt, dueDate });
        d.voucherNo = FeeRecord.makeVoucherNo(month, d._id);
        return d;
      });
    if (docs.length) await FeeRecord.insertMany(docs);
    res.status(201).json({ created: docs.length, skipped: students.length - docs.length });
  } catch (e) {
    handleError(e, res, next);
  }
});

// Edit an unpaid voucher (title, amount, due date). Payment status is never set by hand.
router.put('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const { title, amount, dueDate, status } = req.body;
    const fee = await FeeRecord.findById(req.params.id);
    if (!fee) return res.status(404).json({ message: 'Fee record not found' });
    if (status !== undefined)
      return res.status(400).json({ message: 'Payment status changes automatically when the student or parent pays online.' });
    if (fee.status === 'paid') return res.status(409).json({ message: 'Paid vouchers cannot be changed.' });

    if (title !== undefined && title.trim()) fee.title = title.trim();
    if (amount !== undefined && amount !== '') {
      const amt = Number(amount);
      if (!Number.isFinite(amt) || amt < 0) return res.status(400).json({ message: 'Amount must be a positive number' });
      fee.amount = amt;
    }
    if (dueDate) {
      if (!DATE_RE.test(dueDate)) return res.status(400).json({ message: 'Invalid due date' });
      fee.dueDate = dueDate;
    }
    await fee.save();
    res.json(shape(await populate(FeeRecord.findById(fee._id))));
  } catch (e) {
    handleError(e, res, next);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    await FeeRecord.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) {
    handleError(e, res, next);
  }
});

// ---------- Student / parent ----------

// Student: own fees. Parent: each child's fees.
// GET /api/fees/my
router.get('/my', authorize('student', 'parent'), async (req, res, next) => {
  try {
    const filter = req.user.role === 'student' ? { user: req.user.id } : { parent: req.user.id };
    const students = await Student.find(filter).populate('user', 'name').populate('class', 'name section');
    const fees = await populate(
      FeeRecord.find({ student: { $in: students.map((s) => s._id) } })
    ).sort({ month: -1, createdAt: -1 });

    res.json(
      students.map((s) => {
        const mine = fees.filter((f) => idOf(f.student) === String(s._id)).map(shape);
        const sum = (list) => list.reduce((t, f) => t + f.amount, 0);
        return {
          studentId: s._id,
          name: s.user?.name || '',
          className: classLabel(s.class),
          summary: {
            billed: sum(mine),
            paid: sum(mine.filter((f) => f.status === 'paid')),
            outstanding: sum(mine.filter((f) => f.status === 'unpaid')),
          },
          fees: mine,
        };
      })
    );
  } catch (e) {
    handleError(e, res, next);
  }
});

// ---------- Online payment (demo) ----------

// Luhn checksum: catches mistyped card numbers
const luhn = (num) => {
  let sum = 0;
  let alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = Number(num[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
};

// Student or parent pays a voucher. The voucher becomes "paid" immediately, so the admin sees it without doing anything.
// This is a DEMO: no real money moves and the card number is never stored (only the last 4 digits).
// To take real payments, replace the checks below with a call to a payment gateway such as Stripe.
// Test cards: 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 is declined.
// POST /api/fees/:id/pay  { cardholder, cardNumber, expiry: "MM/YY", cvv }
router.post('/:id/pay', authorize('student', 'parent'), async (req, res, next) => {
  try {
    const fee = await FeeRecord.findById(req.params.id).populate('student', 'user parent');
    if (!fee) return res.status(404).json({ message: 'Fee record not found' });

    const mine =
      req.user.role === 'student'
        ? idOf(fee.student?.user) === req.user.id
        : fee.student?.parent && idOf(fee.student.parent) === req.user.id;
    if (!mine) return res.status(403).json({ message: 'Access denied' });
    if (fee.status === 'paid') return res.status(409).json({ message: 'This voucher is already paid' });

    const { cardholder, cardNumber, expiry, cvv } = req.body;
    const digits = String(cardNumber || '').replace(/\s+/g, '');
    if (!cardholder || !String(cardholder).trim()) return res.status(400).json({ message: 'Cardholder name is required' });
    if (!/^\d{13,19}$/.test(digits) || !luhn(digits)) return res.status(400).json({ message: 'Invalid card number' });
    const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(String(expiry || ''));
    if (!m) return res.status(400).json({ message: 'Expiry must be MM/YY' });
    const now = new Date();
    const year = 2000 + Number(m[2]);
    if (year < now.getFullYear() || (year === now.getFullYear() && Number(m[1]) < now.getMonth() + 1))
      return res.status(400).json({ message: 'This card has expired' });
    if (!/^\d{3,4}$/.test(String(cvv || ''))) return res.status(400).json({ message: 'Invalid security code' });

    if (digits === '4000000000000002') return res.status(402).json({ message: 'Your card was declined. Please try another card.' });

    // atomic: only an unpaid voucher can be paid, so a double click cannot pay twice
    const updated = await FeeRecord.findOneAndUpdate(
      { _id: fee._id, status: 'unpaid' },
      {
        $set: {
          status: 'paid',
          paidDate: todayStr(),
          paymentMethod: 'card',
          cardLast4: digits.slice(-4),
          transactionId: 'TXN-' + crypto.randomBytes(5).toString('hex').toUpperCase(),
          paidBy: req.user.id,
        },
      },
      { new: true }
    );
    if (!updated) return res.status(409).json({ message: 'This voucher is already paid' });
    res.json(shape(await populate(FeeRecord.findById(updated._id))));
  } catch (e) {
    handleError(e, res, next);
  }
});

// ---------- Voucher PDF ----------

// GET /api/fees/:id/voucher/pdf
router.get('/:id/voucher/pdf', async (req, res, next) => {
  try {
    const fee = await populate(FeeRecord.findById(req.params.id));
    if (!fee) return res.status(404).json({ message: 'Fee record not found' });

    const { role, id } = req.user;
    const allowed =
      role === 'admin' ||
      (role === 'student' && idOf(fee.student?.user) === id) ||
      (role === 'parent' && fee.student?.parent && idOf(fee.student.parent) === id);
    if (!allowed) return res.status(403).json({ message: 'Access denied' });

    const s = shape(fee);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="fee-voucher-${fee.voucherNo}.pdf"`);
    writeFeeVoucherPdf(res, {
      fee,
      studentName: s.studentName,
      rollNo: s.rollNo,
      className: s.className,
      currency: CURRENCY,
      overdue: s.overdue,
    });
  } catch (e) {
    handleError(e, res, next);
  }
});

module.exports = router;
