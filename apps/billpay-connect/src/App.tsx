import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from '@project/components/ui/sonner';
import Home from './pages/Home';
import BillDetail from './pages/BillDetail';
import PaymentSuccess from './pages/PaymentSuccess';
import PaymentCallback from './pages/PaymentCallback';

export default function App() {
  return (
    <BrowserRouter>
      <Toaster richColors position="top-center" />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/bill/:billId" element={<BillDetail />} />
        <Route path="/payment-success" element={<PaymentSuccess />} />
        <Route path="/payment-callback" element={<PaymentCallback />} />
      </Routes>
    </BrowserRouter>
  );
}
