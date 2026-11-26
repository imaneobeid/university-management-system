import { useEffect, useState } from 'react';
import api from '../api';
import { downloadReportCard } from '../utils/download';

const className = (c) => `${c.name}${c.section ? ' - ' + c.section : ''}`;

// Admin + teacher: class results for an exam, with a PDF report card per student
export default function ReportCards() {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState('');
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api.get('/classes').then((res) => {
      setClasses(res.data);
      if (res.data.length) setClassId(res.data[0]._id);
    });
  }, []);

  useEffect(() => {
    setExams([]);
    setExamId('');
    if (!classId) return;
    api.get('/exams', { params: { class: classId } }).then((res) => {
      setExams(res.data);
      setExamId(res.data[0]?._id || '');
    });
  }, [classId]);

  useEffect(() => {
    if (!examId) return setSummary(null);
    api.get('/results/summary', { params: { exam: examId } }).then((res) => setSummary(res.data));
  }, [examId]);

  return (
    <>
      <h1>Report cards</h1>
      <p className="muted">Class results for an exam. Download each student's report card as a PDF.</p>

      <div className="toolbar-row">
        <select value={classId} onChange={(e) => setClassId(e.target.value)}>
          {classes.length === 0 && <option value="">No classes</option>}
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
            </option>
          ))}
        </select>
        <select value={examId} onChange={(e) => setExamId(e.target.value)}>
          {exams.length === 0 && <option value="">No exams</option>}
          {exams.map((x) => (
            <option key={x._id} value={x._id}>
              {x.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Roll no.</th>
              <th>Name</th>
              <th>Subjects</th>
              <th>Total</th>
              <th>Percentage</th>
              <th>Grade</th>
              <th>Rank</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {summary?.students.map((s) => (
              <tr key={s.studentId}>
                <td>{s.rollNo}</td>
                <td>{s.name}</td>
                <td>{s.subjects}</td>
                <td>{s.obtained === null ? '-' : `${s.obtained} / ${s.possible}`}</td>
                <td className={s.percentage !== null && s.percentage < 50 ? 'pct-low' : ''}>
                  {s.percentage === null ? '-' : `${s.percentage}%`}
                </td>
                <td>{s.grade || '-'}</td>
                <td>{s.rank || '-'}</td>
                <td>
                  {s.subjects > 0 && (
                    <button
                      className="btn edit"
                      onClick={() =>
                        downloadReportCard(examId, s.studentId, `report-card-${s.name.replace(/\s+/g, '-')}.pdf`)
                      }
                    >
                      PDF
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {(!summary || summary.students.length === 0) && (
              <tr>
                <td colSpan="8" className="muted">No students or no exam selected.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
