import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { CURRENCY, money } from '../utils/money';
import { monthLabel } from '../utils/dates';

function Stat({ label, value, to, tone = '' }) {
  const body = (
    <>
      <div className="label">{label}</div>
      <div className={`num ${tone}`}>{value}</div>
    </>
  );
  return to ? (
    <Link to={to} className="card stat">
      {body}
    </Link>
  ) : (
    <div className="card stat">{body}</div>
  );
}

function Lessons({ lessons, day, showClass, showTeacher }) {
  return (
    <div className="card">
      <h3 style={{ margin: '0 0 10px' }}>
        Today's lessons <span className="muted">({day})</span>
      </h3>
      {lessons.length === 0 && (
        <p className="muted" style={{ margin: 0 }}>No lessons scheduled today.</p>
      )}
      {lessons.map((l) => (
        <div className="lesson" key={l.id}>
          <span className="tt-time">
            {l.startTime} - {l.endTime}
          </span>
          <strong>{l.subject}</strong>
          <span className="tt-meta">
            {[showClass && l.className, showTeacher && l.teacher, l.room && `Room ${l.room}`]
              .filter(Boolean)
              .join(' • ')}
          </span>
        </div>
      ))}
    </div>
  );
}

function AdminView({ d }) {
  const a = d.attendanceToday;
  return (
    <>
      <div className="stats">
        <Stat label="Students" value={d.counts.students} to="/students" />
        <Stat label="Teachers" value={d.counts.teachers} to="/admin/teachers" />
        <Stat label="Classes" value={d.counts.classes} to="/admin/classes" />
        <Stat label="Subjects" value={d.counts.subjects} to="/admin/subjects" />
      </div>

      <div className="two-col">
        <div className="card">
          <h3 style={{ margin: '0 0 10px' }}>
            Fees <span className="muted">({monthLabel(d.fees.month)})</span>
          </h3>
          <div className="chips">
            <span className="chip">Billed: {CURRENCY} {money(d.fees.billed)}</span>
            <span className="chip">Collected: {CURRENCY} {money(d.fees.collected)}</span>
            <span className={`chip ${d.fees.outstanding > 0 ? 'pct-low' : ''}`}>
              Outstanding: {CURRENCY} {money(d.fees.outstanding)}
            </span>
          </div>
          <p className={d.fees.overdue > 0 ? 'pct-low' : 'muted'} style={{ margin: '0 0 10px' }}>
            {d.fees.overdue} overdue voucher(s) across all months
          </p>
          <Link to="/admin/fees" className="link">Manage fees</Link>
        </div>

        <div className="card">
          <h3 style={{ margin: '0 0 10px' }}>
            Attendance today <span className="muted">({a.date})</span>
          </h3>
          {a.marked === 0 ? (
            <p className="muted" style={{ margin: '0 0 10px' }}>Not marked yet today.</p>
          ) : (
            <div className="chips">
              <span className="chip">Present: {a.present}</span>
              <span className="chip">Absent: {a.absent}</span>
              <span className="chip">Late: {a.late}</span>
            </div>
          )}
          <Link to="/attendance" className="link">Mark attendance</Link>
        </div>
      </div>
    </>
  );
}

function TeacherView({ d }) {
  return (
    <>
      <div className="stats">
        <Link to="/attendance" className="card stat">
          <div className="label">Quick action</div>
          <div className="num small">Mark attendance</div>
        </Link>
        <Link to="/results/enter" className="card stat">
          <div className="label">Quick action</div>
          <div className="num small">Enter marks</div>
        </Link>
        <Link to="/attendance/report" className="card stat">
          <div className="label">Quick action</div>
          <div className="num small">Attendance report</div>
        </Link>
      </div>
      {d.classTeacherOf.length > 0 && (
        <p className="muted">Class teacher of: {d.classTeacherOf.join(', ')}</p>
      )}
      <Lessons lessons={d.today.lessons} day={d.today.day} showClass />
    </>
  );
}

function ChildView({ c, showName }) {
  const a = c.attendance;
  const r = c.latestResult;
  return (
    <div>
      {showName && (
        <h2 className="section-title">
          {c.name} <span className="muted">({c.className})</span>
        </h2>
      )}
      <div className="stats">
        <Stat
          label={`Attendance (${monthLabel(a.month)})`}
          value={a.percentage === null ? '-' : `${a.percentage}%`}
          to="/my-attendance"
          tone={a.percentage !== null && a.percentage < 75 ? 'low' : ''}
        />
        <Stat
          label={r ? `Latest result: ${r.examName}` : 'Latest result'}
          value={r ? `${r.percentage}% (${r.grade})` : '-'}
          to="/my-results"
        />
        <Stat
          label={c.fees.overdue > 0 ? `Outstanding fees (${c.fees.overdue} overdue)` : 'Outstanding fees'}
          value={`${CURRENCY} ${money(c.fees.outstanding)}`}
          to="/my-fees"
          tone={c.fees.outstanding > 0 ? 'low' : ''}
        />
      </div>
      <Lessons lessons={c.today.lessons} day={c.today.day} showTeacher />
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/dashboard').then((res) => setData(res.data));
  }, []);

  return (
    <>
      <h1>Welcome, {user.name}</h1>
      <p className="muted" style={{ textTransform: 'capitalize' }}>
        Logged in as {user.role}
      </p>

      {!data && <p className="muted">Loading...</p>}
      {data?.role === 'admin' && <AdminView d={data} />}
      {data?.role === 'teacher' && <TeacherView d={data} />}
      {(data?.role === 'student' || data?.role === 'parent') && (
        <>
          {data.children.length === 0 && (
            <div className="card muted">
              {data.role === 'parent'
                ? 'No children are linked to your account yet. Ask the admin to link them.'
                : 'No student record found for your account.'}
            </div>
          )}
          {data.children.map((c) => (
            <ChildView key={c.studentId} c={c} showName={data.role === 'parent'} />
          ))}
        </>
      )}
    </>
  );
}
