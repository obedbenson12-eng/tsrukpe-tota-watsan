import { useState } from 'react';
import { sendRegistrationCode, verifyResetCode } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  phoneNumber: string;
  customerName: string;
  onVerified: () => void;
  onBack: () => void;
}

export default function RegistrationCodeStep({ phoneNumber, customerName, onVerified, onBack }: Props) {
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const send = async () => {
    setSending(true);
    try {
      const res = await sendRegistrationCode({ phoneNumber: phoneNumber.trim(), customerName });
      if (res.success) { setSent(true); toast.success('Code sent to the Admin’s phone.'); }
      else toast.error(res.error ?? 'Failed to send code.');
    } catch { toast.error('Failed to send code.'); }
    finally { setSending(false); }
  };

  const verify = async () => {
    setVerifying(true);
    try {
      const res = await verifyResetCode({ phoneNumber: phoneNumber.trim(), code: code.trim() });
      if (res.valid) { toast.success('Code confirmed.'); onVerified(); }
      else toast.error(res.error ?? 'Invalid code.');
    } catch { toast.error('Failed to verify code.'); }
    finally { setVerifying(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
        <ShieldCheck className="text-primary mt-0.5 flex-shrink-0" size={18} />
        <p className="text-sm text-foreground">
          Send a confirmation code to the <strong>Admin’s phone</strong>, then enter the code the Admin gives you to confirm registration of <strong>{customerName}</strong>.
        </p>
      </div>
      <Button type="button" variant="outline" className="w-full" onClick={send} disabled={sending}>
        {sending && <Loader2 size={14} className="animate-spin mr-2" />}
        {sent ? 'Resend Code' : 'Send Code'}
      </Button>
      {sent && (
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="Enter 6-digit code"
          className="text-center font-mono tracking-[0.4em] text-lg"
          inputMode="numeric"
        />
      )}
      <div className="flex gap-3">
        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={onBack}>Back</Button>
        <Button type="button" size="sm" className="flex-1 font-bold" onClick={verify} disabled={!sent || code.length !== 6 || verifying}>
          {verifying ? 'Confirming...' : 'Confirm Code'}
        </Button>
      </div>
    </div>
  );
}
