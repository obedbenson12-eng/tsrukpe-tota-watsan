import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AccountInfoCard from '@/components/AccountInfoCard';
import BillBreakdownCard from '@/components/BillBreakdownCard';
import PaymentForm from '@/components/PaymentForm';
import { Skeleton } from '@/components/ui/skeleton';
import { getBill, initiatePayment } from 'zite-endpoints-sdk';
import type { GetBillOutputType } from 'zite-endpoints-sdk';
import { ChevronLeft, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

type BillType = NonNullable<GetBillOutputType['bill']>;
type CustomerType = NonNullable<GetBillOutputType['customer']>;

export default function BillDetail() {
  const { billId } = useParams<{ billId: string }>();
  const { state } = useLocation();
  const navigate = useNavigate();

  const [bill, setBill] = useState<BillType | null>(state?.bill ?? null);
  const [customer, setCustomer] = useState<CustomerType | null>(state?.customer ?? null);
  const [loading, setLoading] = useState(!bill);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (bill || !billId) return;
    getBill({ billId }).then(data => {
      setBill(data.bill);
      setCustomer(data.customer);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [billId]);

  const balance = Math.max(0, (bill?.amountDue || 0) - (bill?.amountPaid || 0));

  const handlePay = async (amount: number) => {
    if (!billId) return;
    setPaying(true);
    try {
      const result = await initiatePayment({ billId, amount });
      // Redirect to Paystack hosted payment page
      window.location.href = result.authorizationUrl;
    } catch (err: any) {
      setPaying(false);
      toast.error(err?.message || 'Failed to initiate payment. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <div className="flex-1 container mx-auto px-4 py-8 max-w-2xl space-y-4">
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-44 w-full rounded-lg" />
          <Skeleton className="h-52 w-full rounded-lg" />
        </div>
        <Footer />
      </div>
    );
  }

  if (!bill || !customer) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <div className="flex-1 container mx-auto px-4 py-16 text-center">
          <p className="text-muted-foreground">Bill not found.</p>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <div className="flex-1 container mx-auto px-4 py-8 max-w-2xl flex flex-col gap-5">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
        >
          <ChevronLeft className="w-4 h-4" /> Back to Home
        </button>

        <AccountInfoCard customer={customer} />
        <BillBreakdownCard bill={bill} />

        {bill.billStatus === 'Paid' ? (
          <div className="bg-card border border-border rounded-lg p-8 flex flex-col items-center gap-3 text-center">
            <CheckCircle2 className="w-8 h-8 text-primary" />
            <p className="font-semibold text-card-foreground">This bill has been fully paid</p>
            <p className="text-sm text-muted-foreground">No payment is due at this time.</p>
          </div>
        ) : (
          <PaymentForm totalDue={balance} onPay={handlePay} loading={paying} />
        )}
      </div>
      <Footer />
    </div>
  );
}
