import { useEffect, useState } from 'react';
import api from '../api';
import { thisMonth } from '../utils/dates';

const className = (c) => `${c.name}${c.section ? ' - ' + c.section : ''}`;

// Admin + teacher: monthly attendance report for a class
export default function AttendanceReport() {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [month, setMonth] = useState(thisMonth());
  const [report, setReport] = useState(null);

  useEffect(() => {
    api.get('/classes').then((res) => {
      setClasses(res.data);
      if (res.data.length) setClassId(res.data[0]._id);
    });
  }, []);

  useEffect(() => {
    if (!classId || !month) return setReport(null);
    api.get('/attendance/report', { params: { class: classId, month } }).then((res) => setReport(res.data));
  }, [classId, month]);

  const downloadCsv = () => {
    const cls = classes.find((c) => c._id === classId);
    const lines = [['Roll no', 'Name', 'Present', 'Absent', 'Late', 'Total', 'Attendance %']];
    report.students.forEach((s) =>
      lines.push([s.rollNo, s.name, s.present, s.absent, s.late, s.total, s.percentage ?? ''])
    );
    const csv = lines.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `attendance-${cls ? className(cls).replace(/\s+/g, '') : 'class'}-${month}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <h1>Attendance report</h1>
      <p className="muted">Attendance % counts present and late as attended. Below 75% is highlighted.</p>

      <div className="toolbar-row">
        <select value={classId} onChange={(e) => setClassId(e.target.value)}>
          {classes.length === 0 && <option value="">No classes</option>}
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
            </option>
          ))}
        </select>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        {report && report.students.length > 0 && (
          <button className="btn edit" onClick={downloadCsv}>Download CSV</button>
        )}
      </div>

      {report && <p className="muted">Days with attendance marked: {report.daysMarked}</p>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Roll no.</th>
              <th>Name</th>
              <th>Present</th>
              <th>Absent</th>
              <th>Late</th>
              <th>Total</th>
              <th>Attendance</th>
            </tr>
          </thead>
          <tbody>
            {report?.students.map((s) => (
              <tr key={s.studentId}>
                <td>{s.rollNo}</td>
                <td>{s.name}</td>
                <td>{s.present}</td>
                <td>{s.absent}</td>
                <td>{s.late}</td>
                <td>{s.total}</td>
                <td className={s.percentage !== null && s.percentage < 75 ? 'pct-low' : ''}>
                  {s.percentage === null ? '-' : `${s.percentage}%`}
                </td>
              </tr>
            ))}
            {(!report || report.students.length === 0) && (
              <tr>
                <td colSpan="7" className="muted">No students or no attendance for this month.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
