const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    rollNo: { type: String, required: true, trim: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // a user with role "parent"
  },
  { timestamps: true }
);
studentSchema.index({ class: 1, rollNo: 1 }, { unique: true });

module.exports = mongoose.model('Student', studentSchema);
