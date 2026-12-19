import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import { WardDashboard } from '@/features/census/WardDashboard';
import { MainLayout } from '@/layout/MainLayout';
import { FullPageSpinner } from '@/ui/Spinner';
import { AppProvider } from './AppProvider';
import { ProtectedRoute } from './ProtectedRoute';
import { RouteError } from './RouteError';

const router = createBrowserRouter([
    {
        errorElement: <RouteError />,
        hydrateFallbackElement: <FullPageSpinner />,
        children: [
            {
                path: '/login',
                lazy: async () => ({ Component: (await import('@/pages/LoginPage')).LoginPage }),
            },
            {
                element: <ProtectedRoute />,
                children: [{
                    element: <MainLayout />,
                    children: [
                        { path: '/', element: <WardDashboard /> },
                        {
                            path: '/evos',
                            lazy: async () => ({
                                Component: (await import('@/features/evos-bh/EvosBhTracker')).EvosBhTracker,
                            }),
                        },
                    ],
                }],
            },
            { path: '*', element: <Navigate to="/" replace /> },
        ],
    },
]);

export function App() {
    return (
        <AppProvider>
            <Toaster position="top-right" richColors />
            <RouterProvider router={router} />
        </AppProvider>
    );
}
