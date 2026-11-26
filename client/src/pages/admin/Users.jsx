import { useEffect, useMemo, useState } from 'react';
import api from '../../api';
import { useAuth } from '../../context/AuthContext';

const EMPTY = { name: '', email: '', password: '', role: 'parent' };
const EDITABLE = ['admin', 'parent']; // teachers and students are managed on their own pages

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/users').then((res) => setUsers(res.data));
  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? users.filter((u) => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q)) : users;
  }, [users, search]);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (u) => {
    setError('');
    setEditingId(u._id);
    setForm({ name: u.name, email: u.email, password: '', role: u.role });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.put(`/users/${editingId}`, form);
      else await api.post('/users', form);
      reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save user');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this user?')) return;
    setError('');
    try {
      await api.delete(`/users/${id}`);
      if (editingId === id) reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete user');
    }
  };

  return (
    <>
      <h1>Users</h1>
      <p className="muted">Add admins and parents here. Teachers and students are added on their own pages.</p>

      <form className="card form-grid" onSubmit={handleSubmit} autoComplete="off">
        <input placeholder="Full name" value={form.name} onChange={set('name')} required />
        <input type="email" autoComplete="off" placeholder="Email" value={form.email} onChange={set('email')} required />
        <input
          type="password"
          autoComplete="new-password"
          placeholder={editingId ? 'New password (blank = keep)' : 'Password (min 6)'}
          value={form.password}
          onChange={set('password')}
          required={!editingId}
        />
        <select value={form.role} onChange={set('role')} disabled={editingId === me.id}>
          <option value="parent">Parent</option>
          <option value="admin">Admin</option>
        </select>
        <button className="btn">{editingId ? 'Save changes' : 'Add user'}</button>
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
          placeholder="Search name, email or role"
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
              <th>Role</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u._id} className={editingId === u._id ? 'editing' : ''}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <span className={`badge ${u.role}`}>{u.role}</span>
                </td>
                <td>
                  <div className="row-actions">
                    {EDITABLE.includes(u.role) && (
                      <button className="btn edit" onClick={() => startEdit(u)}>Edit</button>
                    )}
                    {u._id !== me.id && (
                      <button className="btn danger" onClick={() => handleDelete(u._id)}>Delete</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan="4" className="muted">No users found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
