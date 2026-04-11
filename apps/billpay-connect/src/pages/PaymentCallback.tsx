import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { checkPayment } from 'zite-endpoints-sdk';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PaymentCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const reference = searchParams.get('reference') || searchParams.get('trxref') || '';
  const [status, setStatus] = useState<'verifying' | 'success' | 'failed'>('verifying');

  useEffect(() => {
    if (!reference) { setStatus('failed'); return; }

    checkPayment({ reference }).then(result => {
      if (result.status === 'success') {
        setStatus('success');
      } else {
        setStatus('failed');
      }
    }).catch(() => setStatus('failed'));
  }, [reference]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <div className="flex-1 container mx-auto px-4 py-16 flex flex-col items-center justify-center text-center max-w-md gap-5">
        {status === 'verifying' && (
          <>
            <Loader2 className="w-12 h-12 text-primary animate-spin" />
            <h2 className="text-xl font-bold text-foreground">Verifying Payment...</h2>
            <p className="text-sm text-muted-foreground">Please wait while we confirm your payment.</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle2 className="w-16 h-16 text-green-600" />
            <h2 className="text-xl font-bold text-foreground">Payment Successful!</h2>
            <p className="text-sm text-muted-foreground">
              Your payment (Ref: {reference}) has been confirmed. Thank you!
            </p>
            <Button onClick={() => navigate('/')} className="mt-4">Back to Home</Button>
          </>
        )}
        {status === 'failed' && (
          <>
            <XCircle className="w-16 h-16 text-destructive" />
            <h2 className="text-xl font-bold text-foreground">Payment Could Not Be Verified</h2>
            <p className="text-sm text-muted-foreground">
              {reference ? `Reference: ${reference}` : 'No payment reference found.'}
            </p>
            <Button onClick={() => navigate('/')} variant="outline" className="mt-4">Back to Home</Button>
          </>
        )}
      </div>
      <Footer />
    </div>
  );
}
