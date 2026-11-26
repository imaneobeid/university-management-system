import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Sidebar links per role. Add new pages here as we build them.
const NAV = {
  admin: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/classes', label: 'Classes' },
    { to: '/admin/teachers', label: 'Teachers' },
    { to: '/students', label: 'Students' },
    { to: '/admin/subjects', label: 'Subjects' },
    { to: '/admin/timetable', label: 'Timetable' },
    { to: '/attendance', label: 'Attendance' },
    { to: '/attendance/report', label: 'Attendance report' },
    { to: '/exams', label: 'Exams' },
    { to: '/results/enter', label: 'Enter marks' },
    { to: '/results/report-cards', label: 'Report cards' },
    { to: '/admin/fees', label: 'Fees' },
  ],
  teacher: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/students', label: 'Students' },
    { to: '/my-timetable', label: 'Timetable' },
    { to: '/attendance', label: 'Attendance' },
    { to: '/attendance/report', label: 'Attendance report' },
    { to: '/exams', label: 'Exams' },
    { to: '/results/enter', label: 'Enter marks' },
    { to: '/results/report-cards', label: 'Report cards' },
  ],
  student: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/my-timetable', label: 'Timetable' },
    { to: '/my-attendance', label: 'Attendance' },
    { to: '/my-results', label: 'Results' },
    { to: '/my-fees', label: 'Fees' },
  ],
  parent: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/my-timetable', label: 'Timetable' },
    { to: '/my-attendance', label: 'Attendance' },
    { to: '/my-results', label: 'Results' },
    { to: '/my-fees', label: 'Fees' },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <h2 className="brand">UMS</h2>
        <nav>
          {NAV[user.role].map((item) => (
            <NavLink key={item.to} to={item.to} end>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who">
            <strong>{user.name}</strong>
            <span className="role">{user.role}</span>
          </div>
          <NavLink to="/profile" className="foot-link">
            Change password
          </NavLink>
          <button className="btn ghost" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
