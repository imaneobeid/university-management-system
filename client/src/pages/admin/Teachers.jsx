import { useEffect, useState } from 'react';
import api from '../../api';

const EMPTY = { name: '', email: '', password: '', subject: '', phone: '' };

export default function Teachers() {
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/teachers').then((res) => setTeachers(res.data));
  useEffect(() => {
    load();
  }, []);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const shown = teachers.filter((t) =>
    `${t.user?.name} ${t.user?.email} ${t.subject}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (t) => {
    setError('');
    setEditingId(t._id);
    setForm({
      name: t.user?.name || '',
      email: t.user?.email || '',
      password: '',
      subject: t.subject || '',
      phone: t.phone || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.put(`/teachers/${editingId}`, form);
      else await api.post('/teachers', form);
      reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save teacher');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this teacher, their login account and their timetable slots?')) return;
    await api.delete(`/teachers/${id}`);
    if (editingId === id) reset();
    load();
  };

  return (
    <>
      <h1>Teachers</h1>

      <form className="card form-grid" onSubmit={handleSubmit} autoComplete="off">
        <input placeholder="Full name" value={form.name} onChange={set('name')} required />
        <input
          type="email"
          autoComplete="off"
          placeholder="Email"
          value={form.email}
          onChange={set('email')}
          required
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder={editingId ? 'New password (blank = keep)' : 'Password (min 6)'}
          value={form.password}
          onChange={set('password')}
          required={!editingId}
        />
        <input placeholder="Subject (optional)" value={form.subject} onChange={set('subject')} />
        <input placeholder="Phone (optional)" value={form.phone} onChange={set('phone')} />
        <button className="btn">{editingId ? 'Save changes' : 'Add teacher'}</button>
        {editingId && (
          <button type="button" className="btn cancel" onClick={reset}>
            Cancel
          </button>
        )}
      </form>
      {error && <div className="alert">{error}</div>}

      <div className="toolbar-row">
        <input
          className="search"
          placeholder="Search name, email or subject"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Subject</th>
              <th>Phone</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t._id} className={editingId === t._id ? 'editing' : ''}>
                <td>{t.user?.name}</td>
                <td>{t.user?.email}</td>
                <td>{t.subject || '-'}</td>
                <td>{t.phone || '-'}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn edit" onClick={() => startEdit(t)}>Edit</button>
                    <button className="btn danger" onClick={() => handleDelete(t._id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan="5" className="muted">No teachers yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
