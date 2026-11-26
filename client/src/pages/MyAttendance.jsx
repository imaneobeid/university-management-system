import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { thisMonth } from '../utils/dates';

// Student: own attendance. Parent: each child's attendance.
export default function MyAttendance() {
  const { user } = useAuth();
  const [month, setMonth] = useState(thisMonth());
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!month) return;
    setLoaded(false);
    api
      .get('/attendance/my', { params: { month } })
      .then((res) => setItems(res.data))
      .finally(() => setLoaded(true));
  }, [month]);

  return (
    <>
      <h1>Attendance</h1>
      <p className="muted">
        {user.role === 'parent' ? "Your children's attendance" : 'Your attendance record'}
      </p>

      <div className="toolbar-row">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      {loaded && items.length === 0 && (
        <div className="card muted">
          {user.role === 'parent' ? 'No children are linked to your account yet.' : 'No student record found.'}
        </div>
      )}

      {items.map((it) => (
        <div className="card" key={it.studentId}>
          <h3 style={{ margin: 0 }}>{it.name}</h3>
          <p className="muted" style={{ margin: '2px 0 0' }}>{it.className}</p>
          <div className="chips">
            <span className="chip">Present: {it.summary.present}</span>
            <span className="chip">Absent: {it.summary.absent}</span>
            <span className="chip">Late: {it.summary.late}</span>
            <span className={`chip ${it.summary.percentage !== null && it.summary.percentage < 75 ? 'pct-low' : ''}`}>
              Attendance: {it.summary.percentage === null ? '-' : `${it.summary.percentage}%`}
            </span>
          </div>
          {it.records.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>No attendance recorded this month.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {it.records.map((r) => (
                    <tr key={r.date}>
                      <td>{r.date}</td>
                      <td>
                        <span className={`badge ${r.status}`}>{r.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </>
  );
}
