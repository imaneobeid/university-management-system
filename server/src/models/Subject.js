const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true }, // e.g. "Mathematics"
    code: { type: String, default: '', trim: true }, // e.g. "MATH101"
  },
  { timestamps: true }
);

module.exports = mongoose.model('Subject', subjectSchema);
