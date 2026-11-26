const mongoose = require('mongoose');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/; // HH:MM, 24-hour

const entrySchema = new mongoose.Schema(
  {
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    day: { type: String, enum: DAYS, required: true },
    startTime: { type: String, required: true, match: TIME },
    endTime: { type: String, required: true, match: TIME },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // user with role teacher
    room: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TimetableEntry', entrySchema);
module.exports.DAYS = DAYS;
