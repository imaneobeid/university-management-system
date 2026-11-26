const mongoose = require('mongoose');

const examSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g. "Midterm 2026"
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    totalMarks: { type: Number, required: true, min: 1, default: 100 }, // per subject
    date: { type: String, default: '' }, // optional YYYY-MM-DD
  },
  { timestamps: true }
);
examSchema.index({ name: 1, class: 1 }, { unique: true });

module.exports = mongoose.model('Exam', examSchema);
