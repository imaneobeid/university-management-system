import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import Users from './pages/admin/Users';
import Classes from './pages/admin/Classes';
import Teachers from './pages/admin/Teachers';
import Subjects from './pages/admin/Subjects';
import Timetable from './pages/admin/Timetable';
import MyTimetable from './pages/MyTimetable';
import Attendance from './pages/Attendance';
import AttendanceReport from './pages/AttendanceReport';
import MyAttendance from './pages/MyAttendance';
import Exams from './pages/Exams';
import EnterMarks from './pages/EnterMarks';
import ReportCards from './pages/ReportCards';
import MyResults from './pages/MyResults';
import MyFees from './pages/MyFees';
import ChangePassword from './pages/ChangePassword';
import Fees from './pages/admin/Fees';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Any logged-in user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<ChangePassword />} />

          {/* Teacher, student, parent */}
          <Route element={<ProtectedRoute roles={['teacher', 'student', 'parent']} />}>
            <Route path="/my-timetable" element={<MyTimetable />} />
          </Route>

          {/* Student, parent */}
          <Route element={<ProtectedRoute roles={['student', 'parent']} />}>
            <Route path="/my-attendance" element={<MyAttendance />} />
            <Route path="/my-results" element={<MyResults />} />
            <Route path="/my-fees" element={<MyFees />} />
          </Route>

          {/* Admin + teacher */}
          <Route element={<ProtectedRoute roles={['admin', 'teacher']} />}>
            <Route path="/students" element={<Students />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/attendance/report" element={<AttendanceReport />} />
            <Route path="/exams" element={<Exams />} />
            <Route path="/results/enter" element={<EnterMarks />} />
            <Route path="/results/report-cards" element={<ReportCards />} />
          </Route>

          {/* Admin only */}
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/users" element={<Users />} />
            <Route path="/admin/classes" element={<Classes />} />
            <Route path="/admin/teachers" element={<Teachers />} />
            <Route path="/admin/subjects" element={<Subjects />} />
            <Route path="/admin/timetable" element={<Timetable />} />
            <Route path="/admin/fees" element={<Fees />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
