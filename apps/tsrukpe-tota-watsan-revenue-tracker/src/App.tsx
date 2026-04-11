import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import PaymentPage from './pages/PaymentPage';
import RecordsPage from './pages/RecordsPage';
import AboutPage from './pages/AboutPage';
import CustomersPage from './pages/CustomersPage';
import BillingPage from './pages/BillingPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/pay" element={<PaymentPage />} />
            <Route path="/records" element={<RecordsPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/about" element={<AboutPage />} />
          </Routes>
        </main>
        <Footer />
      </div>
      <Toaster position="top-right" />
    </BrowserRouter>
  );
}
