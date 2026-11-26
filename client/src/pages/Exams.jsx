import { useEffect, useState } from 'react';
import api from '../api';

const EMPTY = { name: '', classId: '', totalMarks: 100, date: '' };
const className = (c) => (c ? `${c.name}${c.section ? ' - ' + c.section : ''}` : '-');

// Admin + teacher: create and manage exams per class
export default function Exams() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/exams').then((res) => setExams(res.data));
  useEffect(() => {
    load();
    api.get('/classes').then((res) => setClasses(res.data));
  }, []);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (ex) => {
    setError('');
    setEditingId(ex._id);
    setForm({ name: ex.name, classId: ex.class?._id || '', totalMarks: ex.totalMarks, date: ex.date || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.put(`/exams/${editingId}`, form);
      else await api.post('/exams', form);
      reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save exam');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this exam and all its marks?')) return;
    await api.delete(`/exams/${id}`);
    if (editingId === id) reset();
    load();
  };

  return (
    <>
      <h1>Exams</h1>
      <p className="muted">Create an exam for a class, then enter marks subject by subject.</p>

      {classes.length === 0 && (
        <div className="alert">
          No classes available. Admins create classes; teachers see the classes they teach or are class teacher of.
        </div>
      )}
      <form className="card form-grid" onSubmit={handleSubmit}>
        <input placeholder="Exam name (e.g. Midterm 2026)" value={form.name} onChange={set('name')} required />
        <select value={form.classId} onChange={set('classId')} required disabled={!!editingId}>
          <option value="">Select class</option>
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
            </option>
          ))}
        </select>
        <input
          type="number"
          min="1"
          placeholder="Total marks per subject"
          value={form.totalMarks}
          onChange={set('totalMarks')}
          required
        />
        <input type="date" value={form.date} onChange={set('date')} />
        <button className="btn">{editingId ? 'Save changes' : 'Add exam'}</button>
        {editingId && (
          <button type="button" className="btn cancel" onClick={reset}>
            Cancel
          </button>
        )}
      </form>
      {error && <div className="alert">{error}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Exam</th>
              <th>Class</th>
              <th>Marks per subject</th>
              <th>Date</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {exams.map((ex) => (
              <tr key={ex._id} className={editingId === ex._id ? 'editing' : ''}>
                <td>{ex.name}</td>
                <td>{className(ex.class)}</td>
                <td>{ex.totalMarks}</td>
                <td>{ex.date || '-'}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn edit" onClick={() => startEdit(ex)}>Edit</button>
                    <button className="btn danger" onClick={() => handleDelete(ex._id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {exams.length === 0 && (
              <tr>
                <td colSpan="5" className="muted">No exams yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
