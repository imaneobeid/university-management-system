import { useEffect, useMemo, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const className = (c) => `${c.name}${c.section ? ' - ' + c.section : ''}`;

// Admin: any subject. Teacher: only the subjects they teach in the chosen class (from the timetable).
export default function EnterMarks() {
  const { user } = useAuth();
  const isTeacher = user.role === 'teacher';
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [scope, setScope] = useState(null);
  const [subjectId, setSubjectId] = useState('');
  const [exam, setExam] = useState(null);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/classes').then((res) => {
      setClasses(res.data);
      if (res.data.length) setClassId(res.data[0]._id);
    });
    api.get('/subjects').then((res) => setSubjects(res.data));
    if (isTeacher) api.get('/me/scope').then((res) => setScope(res.data));
  }, []);

  const availableSubjects = useMemo(
    () => (isTeacher ? subjects.filter((s) => scope?.subjectsByClass[classId]?.includes(s._id)) : subjects),
    [subjects, scope, classId, isTeacher]
  );

  useEffect(() => {
    if (!availableSubjects.find((s) => s._id === subjectId)) setSubjectId(availableSubjects[0]?._id || '');
  }, [availableSubjects]);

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
    setMsg('');
    setError('');
    if (!examId || !subjectId) {
      setExam(null);
      return setRows([]);
    }
    api.get('/results/sheet', { params: { exam: examId, subject: subjectId } }).then((res) => {
      setExam(res.data.exam);
      setRows(res.data.rows.map((r) => ({ ...r, marks: r.marks === null ? '' : String(r.marks) })));
    });
  }, [examId, subjectId]);

  const setMarks = (studentId, value) => {
    setMsg('');
    setRows(rows.map((r) => (r.studentId === studentId ? { ...r, marks: value } : r)));
  };

  const handleSave = async () => {
    setError('');
    setMsg('');
    const bad = rows.find(
      (r) => r.marks !== '' && (isNaN(Number(r.marks)) || Number(r.marks) < 0 || Number(r.marks) > exam.totalMarks)
    );
    if (bad) return setError(`Marks must be between 0 and ${exam.totalMarks} (check ${bad.name}).`);
    try {
      await api.post('/results/sheet', {
        examId,
        subjectId,
        records: rows.map((r) => ({ studentId: r.studentId, marks: r.marks })),
      });
      setMsg('Marks saved.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save marks');
    }
  };

  const missing = [];
  if (classes.length === 0) missing.push('a class');
  else if (exams.length === 0) missing.push('an exam for this class (Exams page)');
  if (subjects.length === 0) missing.push('a subject');

  const noSubjectsForTeacher =
    isTeacher && scope && classId && subjects.length > 0 && availableSubjects.length === 0;

  return (
    <>
      <h1>Enter marks</h1>
      <p className="muted">
        Choose a class, exam and subject, then type each student's mark. Leave blank to clear.
        {isTeacher && ' You can only enter marks for the subjects you teach in each class.'}
      </p>
      {missing.length > 0 && <div className="alert">Add {missing.join(' and ')} first.</div>}
      {isTeacher && scope && classes.length === 0 && (
        <div className="alert">
          You have no classes yet. The admin needs to add you to a timetable slot or make you a class teacher.
        </div>
      )}
      {noSubjectsForTeacher && (
        <div className="alert">
          You are not assigned to teach any subject in this class. Ask the admin to add you to its timetable.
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
        <select value={examId} onChange={(e) => setExamId(e.target.value)}>
          {exams.length === 0 && <option value="">No exams</option>}
          {exams.map((x) => (
            <option key={x._id} value={x._id}>
              {x.name}
            </option>
          ))}
        </select>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          {availableSubjects.length === 0 && <option value="">No subjects</option>}
          {availableSubjects.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="alert">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      {exam && (
        <>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Roll no.</th>
                  <th>Name</th>
                  <th>Marks (out of {exam.totalMarks})</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.studentId}>
                    <td>{r.rollNo}</td>
                    <td>{r.name}</td>
                    <td>
                      <input
                        className="num-input"
                        type="number"
                        min="0"
                        max={exam.totalMarks}
                        step="0.5"
                        value={r.marks}
                        onChange={(e) => setMarks(r.studentId, e.target.value)}
                      />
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
              <button className="btn" onClick={handleSave}>Save marks</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
