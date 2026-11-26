import { useEffect, useState } from 'react';
import api from '../../api';

const EMPTY = { name: '', section: '', classTeacher: '' };

export default function Classes() {
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/classes').then((res) => setClasses(res.data));
  useEffect(() => {
    load();
    api.get('/teachers').then((res) => setTeachers(res.data));
  }, []);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (c) => {
    setError('');
    setEditingId(c._id);
    setForm({ name: c.name, section: c.section || '', classTeacher: c.classTeacher?._id || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.put(`/classes/${editingId}`, form);
      else await api.post('/classes', form);
      reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save class');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this class?')) return;
    setError('');
    try {
      await api.delete(`/classes/${id}`);
      if (editingId === id) reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete class');
    }
  };

  return (
    <>
      <h1>Classes</h1>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <input placeholder="Class name (e.g. Grade 5)" value={form.name} onChange={set('name')} required />
        <input placeholder="Section (e.g. A)" value={form.section} onChange={set('section')} />
        <select value={form.classTeacher} onChange={set('classTeacher')}>
          <option value="">No class teacher</option>
          {teachers.map((t) => (
            <option key={t._id} value={t.user._id}>
              {t.user.name}
            </option>
          ))}
        </select>
        <button className="btn">{editingId ? 'Save changes' : 'Add class'}</button>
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
              <th>Class</th>
              <th>Section</th>
              <th>Class teacher</th>
              <th>Students</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {classes.map((c) => (
              <tr key={c._id} className={editingId === c._id ? 'editing' : ''}>
                <td>{c.name}</td>
                <td>{c.section || '-'}</td>
                <td>{c.classTeacher?.name || '-'}</td>
                <td>{c.studentCount}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn edit" onClick={() => startEdit(c)}>Edit</button>
                    <button className="btn danger" onClick={() => handleDelete(c._id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {classes.length === 0 && (
              <tr>
                <td colSpan="5" className="muted">No classes yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
