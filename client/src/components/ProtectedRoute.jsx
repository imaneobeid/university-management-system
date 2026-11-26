import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// <ProtectedRoute />                      -> any logged-in user
// <ProtectedRoute roles={['admin']} />    -> only those roles
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center-msg">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
