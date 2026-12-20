import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import { WardDashboard } from '@/features/census/WardDashboard';
import { MainLayout } from '@/layout/MainLayout';
import { Icon } from '@/ui/Icon';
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
            <Toaster
                position="bottom-center"
                theme="system"
                offset={24}
                mobileOffset={{ bottom: 'calc(5.75rem + env(safe-area-inset-bottom, 0px))' }}
                icons={{
                    success: <Icon name="check" size={22} className="text-success" />,
                    error: <Icon name="warning" size={22} className="text-danger" />,
                }}
            />
            <RouterProvider router={router} />
        </AppProvider>
    );
}
