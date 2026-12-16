import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageSkeleton } from './Skeletons';

export function RotaAutenticada() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageSkeleton />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/entrar" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export function RotaAdmin() {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageSkeleton />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/entrar" replace state={{ from: location }} />;
  }

  if (!isAdmin) {
    return (
      <Navigate
        to="/"
        replace
        state={{ errorMessage: 'Você não tem permissão para esta ação' }}
      />
    );
  }

  return <Outlet />;
}

export function RotaVisitante() {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  if (loading) {
    return <PageSkeleton />;
  }

  if (isAuthenticated) {
    return <Navigate to={isAdmin ? '/moderacao' : '/'} replace />;
  }

  return <Outlet />;
}
