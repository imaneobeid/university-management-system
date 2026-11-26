import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import TimetableGrid from '../components/TimetableGrid';

// Read-only timetable for teacher (their lessons), student (their class), parent (children's classes)
export default function MyTimetable() {
  const { user } = useAuth();
  const [entries, setEntries] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .get('/timetable/my')
      .then((res) => setEntries(res.data))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <>
      <h1>My timetable</h1>
      <p className="muted">
        {user.role === 'teacher' && 'Your weekly lessons'}
        {user.role === 'student' && "Your class's weekly schedule"}
        {user.role === 'parent' && "Your children's weekly schedule"}
      </p>
      {loaded && entries.length === 0 && <div className="card muted">No lessons scheduled yet.</div>}
      <TimetableGrid
        entries={entries}
        showClass={user.role !== 'student'}
        showTeacher={user.role !== 'teacher'}
      />
    </>
  );
}
