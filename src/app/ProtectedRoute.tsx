import { Navigate, Outlet } from 'react-router-dom';
import { FullPageSpinner } from '@/ui/Spinner';
import { useAppContext } from './useAppContext';

export function ProtectedRoute() {
    const { session } = useAppContext();
    if (session === undefined) return <FullPageSpinner />;
    return session ? <Outlet /> : <Navigate to="/login" replace />;
}
