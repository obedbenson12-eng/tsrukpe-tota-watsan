import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';
import LoginPage from './pages/LoginPage';
import SplashScreen from './components/SplashScreen';
import { useVisitorTracking } from './hooks/useVisitorTracking';

// Lazy-load all pages — only the current page's code is downloaded
const HomePage            = lazy(() => import('./pages/HomePage'));
const PaymentPage         = lazy(() => import('./pages/PaymentPage'));
const RecordsPage         = lazy(() => import('./pages/RecordsPage'));
const CustomersPage       = lazy(() => import('./pages/CustomersPage'));
const BillingPage         = lazy(() => import('./pages/BillingPage'));
const CustomerHistoryPage = lazy(() => import('./pages/CustomerHistoryPage'));
const AboutPage           = lazy(() => import('./pages/AboutPage'));

function PageSpinner() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 rounded-full border-4 border-border border-t-primary animate-spin" />
    </div>
  );
}

function ProtectedLayout() {
  const { isAuthenticated } = useAuth();
  useVisitorTracking();

  if (!isAuthenticated) return <LoginPage />;

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 relative">
        {/* Water splash background watermark — content area only */}
        <div
          className="fixed pointer-events-none"
          style={{
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundImage: 'url(https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/civhog61Jw8cWsi1VeqCSZ/pasted-image-1782345124094-7iyddtww.jpg)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            opacity: 0.08,
            zIndex: 0,
          }}
        />
        <div className="animate-in fade-in duration-200 relative z-[1]">
          <Suspense fallback={<PageSpinner />}>
            <Routes>
              <Route path="/"        element={<HomePage />} />
              <Route path="/pay"     element={<PaymentPage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/history" element={<CustomerHistoryPage />} />
              <Route path="/about"   element={<AboutPage />} />
              <Route path="*"        element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <SplashScreen />
        <ProtectedLayout />
        <Toaster position="top-right" />
      </BrowserRouter>
    </AuthProvider>
  );
}
