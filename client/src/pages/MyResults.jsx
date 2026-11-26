import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { downloadReportCard } from '../utils/download';

// Student: own results. Parent: each child's results. Both can download PDF report cards.
export default function MyResults() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .get('/results/my')
      .then((res) => setItems(res.data))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <>
      <h1>Results</h1>
      <p className="muted">
        {user.role === 'parent' ? "Your children's exam results" : 'Your exam results'}
      </p>

      {loaded && items.length === 0 && (
        <div className="card muted">
          {user.role === 'parent' ? 'No children are linked to your account yet.' : 'No student record found.'}
        </div>
      )}

      {items.map((it) => (
        <div key={it.studentId}>
          <h2 className="section-title">
            {it.name} <span className="muted">({it.className})</span>
          </h2>
          {it.cards.length === 0 && <div className="card muted">No results published yet.</div>}
          {it.cards.map((c) => (
            <div className="card" key={c.exam.id}>
              <div className="card-head">
                <div>
                  <h3 style={{ margin: 0 }}>{c.exam.name}</h3>
                  {c.exam.date && <span className="muted">{c.exam.date}</span>}
                </div>
                <button
                  className="btn"
                  onClick={() =>
                    downloadReportCard(
                      c.exam.id,
                      it.studentId,
                      `report-card-${it.name.replace(/\s+/g, '-')}-${c.exam.name.replace(/\s+/g, '-')}.pdf`
                    )
                  }
                >
                  Download PDF
                </button>
              </div>
              <div className="chips">
                <span className="chip">
                  Total: {c.obtained} / {c.possible}
                </span>
                <span className={`chip ${c.percentage < 50 ? 'pct-low' : ''}`}>Percentage: {c.percentage}%</span>
                <span className="chip">Grade: {c.grade}</span>
                {c.rank && (
                  <span className="chip">
                    Position: {c.rank} of {c.rankedOf}
                  </span>
                )}
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Marks</th>
                      <th>Out of</th>
                      <th>Percent</th>
                      <th>Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.rows.map((r) => (
                      <tr key={r.subject}>
                        <td>{r.subject}</td>
                        <td>{r.marks}</td>
                        <td>{r.total}</td>
                        <td className={r.percentage < 50 ? 'pct-low' : ''}>{r.percentage}%</td>
                        <td>{r.grade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
