import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingState } from '@/components/StatusStates';
import { useAuth } from '@/context/AuthContext';

export function AdminRoute() {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
        <LoadingState label="Đang xác thực quyền quản trị viên..." />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
