import { useEffect, useState } from 'react';
import api from '../api';
import { today } from '../utils/dates';

const className = (c) => `${c.name}${c.section ? ' - ' + c.section : ''}`;
const STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
];

// Admin + teacher: mark a class's attendance for a day
export default function Attendance() {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(today());
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/classes').then((res) => {
      setClasses(res.data);
      if (res.data.length) setClassId(res.data[0]._id);
    });
  }, []);

  useEffect(() => {
    setMsg('');
    setError('');
    if (!classId || !date) return setRows([]);
    api.get('/attendance', { params: { class: classId, date } }).then((res) => setRows(res.data));
  }, [classId, date]);

  const setStatus = (studentId, status) => {
    setMsg('');
    setRows(rows.map((r) => (r.studentId === studentId ? { ...r, status } : r)));
  };

  const markAll = (status) => {
    setMsg('');
    setRows(rows.map((r) => ({ ...r, status })));
  };

  const handleSave = async () => {
    setError('');
    setMsg('');
    if (rows.some((r) => !r.status)) return setError('Please mark every student before saving.');
    try {
      await api.post('/attendance/mark', {
        classId,
        date,
        records: rows.map((r) => ({ studentId: r.studentId, status: r.status })),
      });
      setMsg('Attendance saved.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save attendance');
    }
  };

  const counts = STATUSES.map((s) => ({ ...s, n: rows.filter((r) => r.status === s.value).length }));

  return (
    <>
      <h1>Attendance</h1>
      <p className="muted">Mark who is present, absent or late.</p>

      {classes.length === 0 && (
        <div className="alert">
          No classes available. Teachers see the classes they teach (timetable) or are class teacher of.
        </div>
      )}

      <div className="toolbar-row">
        <select value={classId} onChange={(e) => setClassId(e.target.value)}>
          {classes.length === 0 && <option value="">No classes</option>}
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
            </option>
          ))}
        </select>
        <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
      </div>

      {error && <div className="alert">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Roll no.</th>
              <th>Name</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.studentId}>
                <td>{r.rollNo}</td>
                <td>{r.name}</td>
                <td>
                  <div className="status-group">
                    {STATUSES.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        className={`st ${s.value} ${r.status === s.value ? 'active' : ''}`}
                        onClick={() => setStatus(r.studentId, s.value)}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan="3" className="muted">No students in this class yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {rows.length > 0 && (
        <div className="save-bar">
          <button className="btn" onClick={handleSave}>Save attendance</button>
          <button className="btn edit" type="button" onClick={() => markAll('present')}>
            Mark all present
          </button>
          <span className="muted" style={{ margin: 0 }}>
            {counts.map((c) => `${c.label}: ${c.n}`).join('  ·  ')}
          </span>
        </div>
      )}
    </>
  );
}
