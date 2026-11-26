import { useEffect, useState } from 'react';
import api from '../../api';

const EMPTY = { name: '', code: '' };

export default function Subjects() {
  const [subjects, setSubjects] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/subjects').then((res) => setSubjects(res.data));
  useEffect(() => {
    load();
  }, []);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (s) => {
    setError('');
    setEditingId(s._id);
    setForm({ name: s.name, code: s.code || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.put(`/subjects/${editingId}`, form);
      else await api.post('/subjects', form);
      reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save subject');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this subject?')) return;
    setError('');
    try {
      await api.delete(`/subjects/${id}`);
      if (editingId === id) reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete subject');
    }
  };

  return (
    <>
      <h1>Subjects</h1>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <input placeholder="Subject name (e.g. Mathematics)" value={form.name} onChange={set('name')} required />
        <input placeholder="Code (optional, e.g. MATH101)" value={form.code} onChange={set('code')} />
        <button className="btn">{editingId ? 'Save changes' : 'Add subject'}</button>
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
              <th>Subject</th>
              <th>Code</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s._id} className={editingId === s._id ? 'editing' : ''}>
                <td>{s.name}</td>
                <td>{s.code || '-'}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn edit" onClick={() => startEdit(s)}>Edit</button>
                    <button className="btn danger" onClick={() => handleDelete(s._id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {subjects.length === 0 && (
              <tr>
                <td colSpan="3" className="muted">No subjects yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
