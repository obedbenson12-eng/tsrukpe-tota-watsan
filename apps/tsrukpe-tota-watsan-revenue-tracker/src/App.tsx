import { lazy, Suspense } from 'react';
// Tsrukpe Tota WATSAN Revenue Tracker
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@project/components/ui/sonner';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Sidebar from './components/Sidebar';
import Footer from './components/Footer';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SplashScreen from './components/SplashScreen';
import { useVisitorTracking } from './hooks/useVisitorTracking';
import UpdateBanner from './components/UpdateBanner';

// Lazy-load all pages — only the current page's code is downloaded
const HomePage            = lazy(() => import('./pages/HomePage'));
const PaymentPage         = lazy(() => import('./pages/PaymentPage'));
const RecordsPage         = lazy(() => import('./pages/RecordsPage'));
const CustomersPage       = lazy(() => import('./pages/CustomersPage'));
const BillingPage         = lazy(() => import('./pages/BillingPage'));
const CustomerHistoryPage = lazy(() => import('./pages/CustomerHistoryPage'));
const AboutPage           = lazy(() => import('./pages/AboutPage'));
const BillSheetsPage      = lazy(() => import('./pages/BillSheetsPage'));
const OwingCustomersPage  = lazy(() => import('./pages/OwingCustomersPage'));
const AccountingReportPage = lazy(() => import('./pages/AccountingReportPage'));

function PageSpinner() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 rounded-full border-4 border-border border-t-primary animate-spin" />
    </div>
  );
}

function ProtectedLayout() {
  const { isAuthenticated, isExpired, expiredUsername, clearExpired } = useAuth();
  useVisitorTracking();

  // Show password reset page when password has expired
  if (isExpired) {
    return <ResetPasswordPage username={expiredUsername} onComplete={clearExpired} />;
  }

  if (!isAuthenticated) return <LoginPage />;

  return (
    <div className="flex flex-col md:flex-row min-h-screen">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
      <main className="flex-1">
        <div className="animate-in fade-in duration-200">
          <Suspense fallback={<PageSpinner />}>
            <Routes>
              <Route path="/login"   element={<HomePage />} />
              <Route path="/portal"  element={<HomePage />} />
              <Route path="/pay"     element={<PaymentPage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/history" element={<CustomerHistoryPage />} />
              <Route path="/bill-sheets" element={<BillSheetsPage />} />
              <Route path="/owing" element={<OwingCustomersPage />} />
              <Route path="/accounting-report" element={<AccountingReportPage />} />
              <Route path="*"        element={<HomePage />} />
            </Routes>
          </Suspense>
        </div>
      </main>
      <Footer />
      </div>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Suspense fallback={<PageSpinner />}><AboutPage /></Suspense>} />
      <Route path="/about" element={<Navigate to="/" replace />} />
      <Route path="/*" element={<ProtectedLayout />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <SplashScreen />
        <AppRoutes />
        <Toaster position="top-right" />
        <UpdateBanner />
      </BrowserRouter>
    </AuthProvider>
  );
}
