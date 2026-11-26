const mongoose = require('mongoose');

const teacherSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    subject: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Teacher', teacherSchema);
