import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';
import LoginPage from './pages/LoginPage';
import HomePage from './pages/HomePage';
import PaymentPage from './pages/PaymentPage';
import RecordsPage from './pages/RecordsPage';
import AboutPage from './pages/AboutPage';
import CustomersPage from './pages/CustomersPage';
import BillingPage from './pages/BillingPage';
import CustomerHistoryPage from './pages/CustomerHistoryPage';
import { useVisitorTracking } from './hooks/useVisitorTracking';

function ProtectedLayout() {
  const { isAuthenticated } = useAuth();

  // Track every unique visitor session (fires once per browser session)
  useVisitorTracking();

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/pay" element={<PaymentPage />} />
          <Route path="/records" element={<RecordsPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/billing" element={<BillingPage />} />
          <Route path="/history" element={<CustomerHistoryPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ProtectedLayout />
        <Toaster position="top-right" />
      </BrowserRouter>
    </AuthProvider>
  );
}
