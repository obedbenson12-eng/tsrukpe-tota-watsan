import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import Home from './pages/Home';
import BillDetail from './pages/BillDetail';
import PaymentSuccess from './pages/PaymentSuccess';

export default function App() {
  return (
    <BrowserRouter>
      <Toaster richColors position="top-center" />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/bill/:billId" element={<BillDetail />} />
        <Route path="/reading/:billId" element={<BillDetail />} />
        <Route path="/payment-success" element={<PaymentSuccess />} />
      </Routes>
    </BrowserRouter>
  );
}
