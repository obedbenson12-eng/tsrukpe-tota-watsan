import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Printer, Home } from 'lucide-react';
import { format } from 'date-fns';

export default function PaymentSuccess() {
  const { state } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!state?.bill) navigate('/');
  }, []);

  if (!state?.bill) return null;

  const { bill, customer, reference, amountPaid } = state;
  const newBalance = Math.max(0, (bill.totalDueGhs || 0) - amountPaid);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <div className="flex-1 container mx-auto px-4 py-12 max-w-lg flex flex-col items-center gap-7">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10 text-primary" />
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-1.5">Payment Successful!</h1>
          <p className="text-muted-foreground">
            Thank you, <span className="text-foreground font-medium">{customer?.fullName}</span>. Your payment has been received.
          </p>
        </div>

        <div className="w-full bg-card border border-border rounded-lg overflow-hidden" id="receipt">
          <div className="bg-primary px-6 py-3 flex items-center justify-between">
            <span className="text-primary-foreground font-semibold text-sm">Payment Receipt — Tsrukpe-Tota WATSAN</span>
            <span className="text-primary-foreground/70 text-xs font-mono hidden sm:block">{reference}</span>
          </div>
          <div className="p-6 flex flex-col gap-3 text-sm">
            <ReceiptRow label="Customer" value={customer?.fullName} />
            <ReceiptRow label="Account No." value={customer?.accountNumber} />
            {bill.billingPeriod && <ReceiptRow label="Billing Period" value={bill.billingPeriod} />}
            <ReceiptRow label="Bill Reference" value={bill.billReference} />
            <ReceiptRow label="Date & Time" value={format(new Date(), 'dd MMM yyyy, h:mm a')} />
            <div className="border-t border-border pt-3 mt-1 flex flex-col gap-2.5">
              <ReceiptRow label="Amount Paid" value={`GHS ${amountPaid?.toFixed(2)}`} bold />
              <ReceiptRow label="Remaining Balance" value={`GHS ${newBalance.toFixed(2)}`} />
              <ReceiptRow label="Status" value="✓ Confirmed" />
            </div>
          </div>
        </div>

        <div className="flex gap-3 w-full">
          <Button variant="outline" className="flex-1 gap-2" onClick={() => window.print()}>
            <Printer className="w-4 h-4" /> Print Receipt
          </Button>
          <Button className="flex-1 gap-2" onClick={() => navigate('/')}>
            <Home className="w-4 h-4" /> Go Home
          </Button>
        </div>
      </div>
      <Footer />
    </div>
  );
}

function ReceiptRow({ label, value, bold }: { label: string; value?: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between items-center ${bold ? 'font-semibold' : ''}`}>
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground">{value || '—'}</span>
    </div>
  );
}
