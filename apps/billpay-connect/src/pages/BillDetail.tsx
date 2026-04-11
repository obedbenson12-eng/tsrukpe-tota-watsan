import { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AccountInfoCard from '@/components/AccountInfoCard';
import BillBreakdownCard from '@/components/BillBreakdownCard';
import PaymentForm, { PaymentStatus } from '@/components/PaymentForm';
import { Skeleton } from '@/components/ui/skeleton';
import { getBill, initiatePayment, checkPayment } from 'zite-endpoints-sdk';
import type { GetBillOutputType } from 'zite-endpoints-sdk';
import { ChevronLeft, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

type BillType = NonNullable<GetBillOutputType['bill']>;
type CustomerType = NonNullable<GetBillOutputType['customer']>;

export default function BillDetail() {
  const { billId } = useParams<{ billId: string }>();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { user, isLoading, loginWithRedirect } = useAuth();

  const [bill, setBill] = useState<BillType | null>(state?.bill ?? null);
  const [customer, setCustomer] = useState<CustomerType | null>(state?.customer ?? null);
  const [loading, setLoading] = useState(!bill);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('idle');
  const [paymentRef, setPaymentRef] = useState('');
  const [paidAmount, setPaidAmount] = useState(0);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user]);

  useEffect(() => {
    if (!user || bill || !billId) return;
    getBill({ billId }).then(data => {
      setBill(data.bill);
      setCustomer(data.customer);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (paymentStatus !== 'polling' || !paymentRef || !billId) return;

    pollingRef.current = setInterval(async () => {
      try {
        const result = await checkPayment({ reference: paymentRef, billId, amountPaid: paidAmount });
        if (result.status === 'success') {
          clearInterval(pollingRef.current!);
          navigate('/payment-success', { state: { bill, customer, reference: paymentRef, amountPaid: paidAmount } });
        } else if (result.status === 'failed') {
          clearInterval(pollingRef.current!);
          setPaymentStatus('failed');
        }
      } catch { /* keep polling */ }
    }, 3000);

    const timeout = setTimeout(() => {
      clearInterval(pollingRef.current!);
      setPaymentStatus('failed');
    }, 120000);

    return () => { clearInterval(pollingRef.current!); clearTimeout(timeout); };
  }, [paymentStatus, paymentRef]);

  const balance = Math.max(0, (bill?.amountDue || 0) - (bill?.amountPaid || 0));

  const handlePay = async (network: string, mobileNumber: string, amount: number) => {
    if (!billId) return;
    setPaymentStatus('pending');
    try {
      const result = await initiatePayment({
        billId,
        amount,
        mobileNetwork: network as 'mtn' | 'vodafone' | 'airtel',
        mobileNumber,
      });
      setPaymentRef(result.reference);
      setPaidAmount(amount);
      setPaymentStatus('polling');
    } catch (err: any) {
      setPaymentStatus('failed');
      toast.error(err?.message || 'Failed to initiate payment. Please try again.');
    }
  };

  if (isLoading || !user) return null;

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
          <p className="text-muted-foreground">Bill not found or access denied.</p>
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
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
        >
          <ChevronLeft className="w-4 h-4" /> Back to Bills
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
          <PaymentForm
            totalDue={balance}
            paymentStatus={paymentStatus}
            onPay={handlePay}
            onRetry={() => setPaymentStatus('idle')}
          />
        )}
      </div>
      <Footer />
    </div>
  );
}
