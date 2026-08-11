import { useState } from 'react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Loader2, CreditCard } from 'lucide-react';

interface Props {
  totalDue: number;
  onPay: (amount: number) => void;
  loading: boolean;
}

export default function PaymentForm({ totalDue, onPay, loading }: Props) {
  const [amount, setAmount] = useState(totalDue.toFixed(2));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed < 1) return;
    onPay(parsed);
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h3 className="font-semibold text-card-foreground mb-1 flex items-center gap-2">
        <CreditCard className="w-4 h-4" /> Pay Your Bill
      </h3>
      <p className="text-xs text-muted-foreground mb-5">
        You will be redirected to Paystack's secure payment page to complete your payment with Mobile Money.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label>Amount to Pay (GHS)</Label>
          <Input type="number" min="1" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required />
          <p className="text-xs text-muted-foreground">You can pay a partial amount. Full balance: GHS {totalDue.toFixed(2)}</p>
        </div>
        <Button type="submit" disabled={loading} className="mt-1 w-full">
          {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
          {loading ? 'Redirecting...' : `Pay GHS ${parseFloat(amount || '0').toFixed(2)}`}
        </Button>
      </form>
    </div>
  );
}
