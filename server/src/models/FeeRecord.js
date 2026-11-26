const mongoose = require('mongoose');

const feeSchema = new mongoose.Schema(
  {
    voucherNo: { type: String, unique: true, sparse: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ }, // YYYY-MM
    title: { type: String, required: true, trim: true }, // e.g. "Tuition fee"
    amount: { type: Number, required: true, min: 0 },
    dueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
    paidDate: { type: String, default: '' },
    paymentMethod: { type: String, enum: ['', 'card', 'cash'], default: '' },
    cardLast4: { type: String, default: '' }, // only the last 4 digits are ever stored
    transactionId: { type: String, default: '' },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
// A student can have one record per fee type per month
feeSchema.index({ student: 1, month: 1, title: 1 }, { unique: true });

const FeeRecord = mongoose.model('FeeRecord', feeSchema);

// e.g. FV-202611-3FA9C2
FeeRecord.makeVoucherNo = (month, id) => `FV-${month.replace('-', '')}-${String(id).slice(-6).toUpperCase()}`;

module.exports = FeeRecord;
