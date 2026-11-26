import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const EMPTY = { name: '', email: '', password: '', rollNo: '', classId: '', parentId: '' };
const className = (c) => (c ? `${c.name}${c.section ? ' - ' + c.section : ''}` : '-');

// Admin: full management. Teacher: read-only list.
export default function Students() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [parents, setParents] = useState([]);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const loadStudents = () =>
    api.get('/students', { params: filter ? { class: filter } : {} }).then((res) => setStudents(res.data));

  useEffect(() => {
    loadStudents();
  }, [filter]);

  useEffect(() => {
    api.get('/classes').then((res) => setClasses(res.data));
    if (isAdmin) api.get('/users').then((res) => setParents(res.data.filter((u) => u.role === 'parent')));
  }, []);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const shown = students.filter((s) =>
    `${s.user?.name} ${s.user?.email} ${s.rollNo}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (s) => {
    setError('');
    setEditingId(s._id);
    setForm({
      name: s.user?.name || '',
      email: s.user?.email || '',
      password: '',
      rollNo: s.rollNo,
      classId: s.class?._id || '',
      parentId: s.parent?._id || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.put(`/students/${editingId}`, form);
      else await api.post('/students', form);
      reset();
      loadStudents();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save student');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this student and their login account?')) return;
    await api.delete(`/students/${id}`);
    if (editingId === id) reset();
    loadStudents();
  };

  return (
    <>
      <h1>Students</h1>

      {isAdmin && (
        <>
          {classes.length === 0 && <div className="alert">Create a class first (Classes page).</div>}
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
            <input placeholder="Roll no." value={form.rollNo} onChange={set('rollNo')} required />
            <select value={form.classId} onChange={set('classId')} required>
              <option value="">Select class</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {className(c)}
                </option>
              ))}
            </select>
            <select value={form.parentId} onChange={set('parentId')}>
              <option value="">No parent linked</option>
              {parents.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.email})
                </option>
              ))}
            </select>
            <button className="btn">{editingId ? 'Save changes' : 'Add student'}</button>
            {editingId && (
              <button type="button" className="btn cancel" onClick={reset}>
                Cancel
              </button>
            )}
          </form>
          {error && <div className="alert">{error}</div>}
        </>
      )}

      <div className="toolbar-row">
        <input
          className="search"
          placeholder="Search name, email or roll no."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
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
              <th>Email</th>
              <th>Class</th>
              <th>Parent</th>
              {isAdmin && <th></th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s._id} className={editingId === s._id ? 'editing' : ''}>
                <td>{s.rollNo}</td>
                <td>{s.user?.name}</td>
                <td>{s.user?.email}</td>
                <td>{className(s.class)}</td>
                <td>{s.parent?.name || '-'}</td>
                {isAdmin && (
                  <td>
                    <div className="row-actions">
                      <button className="btn edit" onClick={() => startEdit(s)}>Edit</button>
                      <button className="btn danger" onClick={() => handleDelete(s._id)}>Delete</button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 6 : 5} className="muted">No students found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
