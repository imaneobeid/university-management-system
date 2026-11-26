import { useState } from 'react';
import api from '../api';

// Any logged-in user can change their own password
export default function ChangePassword() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    if (form.newPassword !== form.confirm) return setError('The new passwords do not match.');
    try {
      await api.put('/auth/password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setMsg('Password updated.');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update the password');
    }
  };

  return (
    <>
      <h1>Change password</h1>
      <p className="muted">Choose a new password for your account (at least 6 characters).</p>
      <form className="card narrow" onSubmit={handleSubmit} autoComplete="off">
        {error && <div className="alert">{error}</div>}
        {msg && <div className="success">{msg}</div>}
        <label>Current password</label>
        <input type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} required />
        <label>New password</label>
        <input type="password" autoComplete="new-password" minLength={6} value={form.newPassword} onChange={set('newPassword')} required />
        <label>Confirm new password</label>
        <input type="password" autoComplete="new-password" minLength={6} value={form.confirm} onChange={set('confirm')} required />
        <button className="btn" style={{ marginTop: 18 }}>Update password</button>
      </form>
    </>
  );
}
