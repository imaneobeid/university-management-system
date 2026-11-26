import { useEffect, useState } from 'react';
import api from '../../api';
import TimetableGrid, { DAYS } from '../../components/TimetableGrid';

const EMPTY = { day: 'Monday', startTime: '08:00', endTime: '09:00', subjectId: '', teacherId: '', room: '' };
const className = (c) => `${c.name}${c.section ? ' - ' + c.section : ''}`;

export default function Timetable() {
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classId, setClassId] = useState('');
  const [entries, setEntries] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/classes').then((res) => {
      setClasses(res.data);
      if (res.data.length) setClassId(res.data[0]._id);
    });
    api.get('/subjects').then((res) => setSubjects(res.data));
    api.get('/teachers').then((res) => setTeachers(res.data));
  }, []);

  const loadEntries = () =>
    classId ? api.get('/timetable', { params: { class: classId } }).then((res) => setEntries(res.data)) : null;

  useEffect(() => {
    reset();
    loadEntries();
  }, [classId]);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (en) => {
    setError('');
    setEditingId(en._id);
    setForm({
      day: en.day,
      startTime: en.startTime,
      endTime: en.endTime,
      subjectId: en.subject?._id || '',
      teacherId: en.teacher?._id || '',
      room: en.room || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, classId };
      if (editingId) await api.put(`/timetable/${editingId}`, payload);
      else await api.post('/timetable', payload);
      reset();
      loadEntries();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save slot');
    }
  };

  const handleDelete = async (en) => {
    if (!window.confirm(`Delete ${en.subject?.name} on ${en.day}?`)) return;
    await api.delete(`/timetable/${en._id}`);
    if (editingId === en._id) reset();
    loadEntries();
  };

  const missing = [];
  if (classes.length === 0) missing.push('a class');
  if (subjects.length === 0) missing.push('a subject');
  if (teachers.length === 0) missing.push('a teacher');

  return (
    <>
      <h1>Timetable</h1>
      {missing.length > 0 && <div className="alert">Add {missing.join(', ')} first (see the sidebar).</div>}

      <div className="toolbar">
        <select value={classId} onChange={(e) => setClassId(e.target.value)}>
          {classes.length === 0 && <option value="">No classes</option>}
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
            </option>
          ))}
        </select>
      </div>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <select value={form.day} onChange={set('day')}>
          {DAYS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <input type="time" value={form.startTime} onChange={set('startTime')} required />
        <input type="time" value={form.endTime} onChange={set('endTime')} required />
        <select value={form.subjectId} onChange={set('subjectId')} required>
          <option value="">Select subject</option>
          {subjects.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
        <select value={form.teacherId} onChange={set('teacherId')} required>
          <option value="">Select teacher</option>
          {teachers.map((t) => (
            <option key={t._id} value={t.user._id}>
              {t.user.name}
            </option>
          ))}
        </select>
        <input placeholder="Room (optional)" value={form.room} onChange={set('room')} />
        <button className="btn" disabled={!classId}>
          {editingId ? 'Save changes' : 'Add slot'}
        </button>
        {editingId && (
          <button type="button" className="btn cancel" onClick={reset}>
            Cancel
          </button>
        )}
      </form>
      {error && <div className="alert">{error}</div>}

      <TimetableGrid entries={entries} onEdit={startEdit} onDelete={handleDelete} editingId={editingId} />
    </>
  );
}
