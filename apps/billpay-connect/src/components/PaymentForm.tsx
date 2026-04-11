import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Smartphone, XCircle } from 'lucide-react';

export type PaymentStatus = 'idle' | 'pending' | 'polling' | 'failed';

interface Props {
  totalDue: number;
  paymentStatus: PaymentStatus;
  onPay: (network: string, mobileNumber: string, amount: number) => void;
  onRetry: () => void;
}

export default function PaymentForm({ totalDue, paymentStatus, onPay, onRetry }: Props) {
  const [network, setNetwork] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [amount, setAmount] = useState(totalDue.toFixed(2));

  if (paymentStatus === 'polling' || paymentStatus === 'pending') {
    return (
      <div className="bg-card border border-border rounded-lg p-10 flex flex-col items-center gap-4 text-center">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
        <h3 className="font-semibold text-card-foreground">Awaiting Your Approval</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          A payment prompt has been sent to your phone.<br />
          Please approve it to complete your payment.
        </p>
      </div>
    );
  }

  if (paymentStatus === 'failed') {
    return (
      <div className="bg-card border border-border rounded-lg p-10 flex flex-col items-center gap-4 text-center">
        <XCircle className="w-10 h-10 text-destructive" />
        <h3 className="font-semibold text-card-foreground">Payment Failed</h3>
        <p className="text-sm text-muted-foreground">Something went wrong or timed out. Please try again.</p>
        <Button variant="outline" onClick={onRetry}>Try Again</Button>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(amount);
    if (!network || !mobileNumber.trim() || isNaN(parsed) || parsed < 1) return;
    onPay(network, mobileNumber.trim(), parsed);
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h3 className="font-semibold text-card-foreground mb-1 flex items-center gap-2">
        <Smartphone className="w-4 h-4" /> Pay via Mobile Money
      </h3>
      <p className="text-xs text-muted-foreground mb-5">You will receive a prompt on your phone to approve the payment.</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label>Mobile Network</Label>
          <Select value={network} onValueChange={setNetwork}>
            <SelectTrigger><SelectValue placeholder="Select your network" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="mtn">MTN Mobile Money</SelectItem>
              <SelectItem value="vodafone">Vodafone Cash</SelectItem>
              <SelectItem value="airtel">AirtelTigo Money</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Mobile Number</Label>
          <Input value={mobileNumber} onChange={e => setMobileNumber(e.target.value)} placeholder="e.g. 0241234567" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Amount to Pay (GHS)</Label>
          <Input type="number" min="1" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required />
          <p className="text-xs text-muted-foreground">You can pay a partial amount. Full balance: GHS {totalDue.toFixed(2)}</p>
        </div>
        <Button type="submit" disabled={!network} className="mt-1 w-full">
          Pay GHS {parseFloat(amount || '0').toFixed(2)}
        </Button>
      </form>
    </div>
  );
}
