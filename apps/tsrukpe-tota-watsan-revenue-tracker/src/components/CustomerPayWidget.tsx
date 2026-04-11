import { useState, useRef, useEffect } from 'react';
import {
  getCustomers, getCustomerBill, initializeCharge,
  verifyPaystackPayment, submitPaystackOtp,
  GetCustomersOutputType,
} from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Search, UserCheck, X, AlertCircle, CheckCircle, Smartphone,
  Clock, RefreshCw, MessageSquare, ChevronRight, Droplets,
} from 'lucide-react';
import { toast } from 'sonner';

type Customer = GetCustomersOutputType['customers'][0];
type Step = 'search' | 'confirm' | 'sending' | 'waiting' | 'otp' | 'submitting_otp' | 'success';

export default function CustomerPayWidget() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadedCustomers, setLoadedCustomers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDrop, setShowDrop] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [billBalance, setBillBalance] = useState<number | null>(null);
  const [billLoading, setBillLoading] = useState(false);

  const [momoPhone, setMomoPhone] = useState('');
  const [provider, setProvider] = useState<'mtn' | 'vod' | 'tgo'>('mtn');
  const [amount, setAmount] = useState('');

  const [step, setStep] = useState<Step>('search');
  const [reference, setReference] = useState('');
  const [displayText, setDisplayText] = useState('');
  const [paystackStatus, setPaystackStatus] = useState('');
  const [otpValue, setOtpValue] = useState('');
  const [pollCount, setPollCount] = useState(0);
  const [receipt, setReceipt] = useState<{ number: string; amount: number } | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getCustomers({}).then(r => { setCustomers(r.customers); setLoadedCustomers(true); });
  }, []);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDrop(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  const filteredCustomers = searchQuery.trim().length > 1
    ? customers.filter(c => {
        const q = searchQuery.toLowerCase();
        return c.fullName?.toLowerCase().includes(q) || c.meterNumber?.toLowerCase().includes(q);
      }).slice(0, 8)
    : [];

  const selectCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    setMomoPhone(c.phoneNumber ?? '');
    setSearchQuery('');
    setShowDrop(false);
    setStep('confirm');
    if (c.fullName) {
      setBillLoading(true);
      getCustomerBill({ customerName: c.fullName })
        .then(res => {
          if (res.hasBill && res.balance && res.balance > 0) {
            setBillBalance(res.balance);
            setAmount(res.balance.toFixed(2));
          } else {
            setBillBalance(0);
          }
        })
        .catch(() => setBillBalance(null))
        .finally(() => setBillLoading(false));
    }
  };

  const reset = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    setSelectedCustomer(null); setSearchQuery(''); setBillBalance(null);
    setMomoPhone(''); setAmount(''); setReference(''); setDisplayText('');
    setPaystackStatus(''); setOtpValue(''); setPollCount(0); setReceipt(null);
    setStep('search');
  };

  const verify = async (ref: string) => {
    const res = await verifyPaystackPayment({
      reference: ref,
      customerName: selectedCustomer?.fullName ?? '',
      customerLocation: selectedCustomer?.location ?? '',
      phoneNumber: momoPhone,
      paymentType: 'Monthly Water Bill',
      collectedBy: 'Customer (Online)',
    });
    return res;
  };

  const startPolling = (ref: string) => {
    let attempts = 0;
    pollRef.current = setInterval(async () => {
      attempts++;
      setPollCount(attempts);
      try {
        const res = await verify(ref);
        if (res.verified) {
          clearInterval(pollRef.current!);
          setReceipt({ number: res.receiptNumber ?? '', amount: res.amount ?? 0 });
          setStep('success');
        } else if (res.status === 'send_otp') {
          clearInterval(pollRef.current!);
          setStep('otp');
        } else if (attempts >= 12) {
          clearInterval(pollRef.current!);
          toast.error('Payment not confirmed in time. Please try again.', { duration: 8000 });
          setStep('confirm');
        }
      } catch {
        if (attempts >= 12) { clearInterval(pollRef.current!); setStep('confirm'); }
      }
    }, 5000);
  };

  const handlePay = async () => {
    if (!amount || parseFloat(amount) <= 0) { toast.error('Enter a valid amount.'); return; }
    if (!momoPhone.trim()) { toast.error('Enter your MoMo phone number.'); return; }
    setStep('sending');
    try {
      const res = await initializeCharge({
        amount: parseFloat(amount),
        phone: momoPhone,
        provider,
        customerName: selectedCustomer?.fullName ?? '',
        paymentType: 'Monthly Water Bill',
      });
      if (!res.success || !res.reference) {
        toast.error(res.error ?? 'Could not initiate payment. Please try again.', { duration: 8000 });
        setStep('confirm');
        return;
      }
      setReference(res.reference);
      setDisplayText(res.displayText ?? '');
      setPaystackStatus(res.status ?? '');
      if (res.status === 'send_otp') {
        setStep('otp');
      } else {
        setStep('waiting');
        startPolling(res.reference);
      }
    } catch {
      toast.error('Network error. Please try again.');
      setStep('confirm');
    }
  };

  const handleSubmitOtp = async () => {
    if (!otpValue.trim()) { toast.error('Enter the OTP code.'); return; }
    setStep('submitting_otp');
    try {
      const res = await submitPaystackOtp({ otp: otpValue.trim(), reference });
      if (!res.success) {
        toast.error(res.error ?? 'Invalid OTP. Please try again.', { duration: 8000 });
        setStep('otp');
        return;
      }
      const verifyRes = await verify(reference);
      if (verifyRes.verified) {
        setReceipt({ number: verifyRes.receiptNumber ?? '', amount: verifyRes.amount ?? 0 });
        setStep('success');
      } else {
        setStep('waiting');
        startPolling(reference);
      }
    } catch {
      toast.error('Network error. Please try again.');
      setStep('otp');
    }
  };

  // ── SUCCESS ──
  if (step === 'success' && receipt) {
    return (
      <div className="text-center py-6 px-4 space-y-4">
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle size={36} className="text-green-600" />
          </div>
        </div>
        <div>
          <p className="text-lg font-bold text-foreground">Payment Successful!</p>
          <p className="text-sm text-muted-foreground mt-1">Thank you, <strong>{selectedCustomer?.fullName}</strong></p>
        </div>
        <div className="bg-muted rounded-xl p-4 text-sm space-y-2 text-left">
          <div className="flex justify-between"><span className="text-muted-foreground">Amount Paid</span><span className="font-bold text-foreground">GHC {receipt.amount.toFixed(2)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Receipt No.</span><span className="font-mono font-semibold text-foreground">#{receipt.number}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Method</span><span className="font-semibold text-foreground">Mobile Money</span></div>
        </div>
        <p className="text-xs text-muted-foreground">A confirmation has been recorded. Please keep your receipt number.</p>
        <Button onClick={reset} className="w-full bg-primary text-primary-foreground font-bold">Make Another Payment</Button>
      </div>
    );
  }

  // ── OTP ──
  if (step === 'otp' || step === 'submitting_otp') {
    return (
      <div className="space-y-4 py-2">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <MessageSquare size={18} className="text-primary" />
          </div>
          <div>
            <p className="font-bold text-foreground text-sm">Enter the OTP sent to your phone</p>
            <p className="text-xs text-muted-foreground mt-0.5">Paystack sent a code to <span className="font-mono font-semibold">{momoPhone}</span> via SMS.</p>
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
          📱 Check your SMS for a message like:<br />
          <span className="font-mono">"Enter code XXXXXX to pay GHS {amount} to Tsrukpe Tota Water..."</span>
        </div>
        <div>
          <Label className="text-sm font-medium">OTP Code</Label>
          <Input
            value={otpValue}
            onChange={e => setOtpValue(e.target.value)}
            placeholder="Enter code"
            className="mt-1 text-center text-2xl font-mono font-bold tracking-[0.5em] h-14"
            maxLength={8}
            disabled={step === 'submitting_otp'}
            onKeyDown={e => e.key === 'Enter' && handleSubmitOtp()}
          />
        </div>
        <Button onClick={handleSubmitOtp} disabled={step === 'submitting_otp' || !otpValue.trim()} className="w-full bg-primary text-primary-foreground font-bold">
          {step === 'submitting_otp' ? <><RefreshCw size={15} className="animate-spin mr-2" />Verifying...</> : <><CheckCircle size={15} className="mr-2" />Confirm Payment</>}
        </Button>
        <button onClick={reset} className="w-full text-xs text-muted-foreground hover:text-foreground text-center">Cancel</button>
      </div>
    );
  }

  // ── WAITING ──
  if (step === 'waiting') {
    const isOffline = paystackStatus === 'pay_offline';
    return (
      <div className="space-y-4 py-2">
        {isOffline ? (
          <>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Smartphone size={18} className="text-amber-700" />
              </div>
              <div>
                <p className="font-bold text-foreground text-sm">Complete payment on your phone</p>
                <p className="text-xs text-muted-foreground mt-0.5">Dial the USSD code on your {provider.toUpperCase()} line to approve.</p>
              </div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm font-semibold text-amber-900">
              {displayText || (provider === 'mtn' ? 'Dial *170# → My Approvals → Approve' : provider === 'vod' ? 'Dial *110# → Pay Bill → Approve' : 'Dial *110# → Approve')}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <div className="relative flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Smartphone size={18} className="text-primary" />
              </div>
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-ping" />
            </div>
            <div>
              <p className="font-bold text-foreground text-sm">Prompt sent to your phone!</p>
              <p className="text-xs text-muted-foreground">{displayText || 'Enter your MoMo PIN to approve the payment.'}</p>
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock size={11} className="animate-pulse" />
            <span>Waiting for confirmation… ({pollCount * 5}s / 60s)</span>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${Math.min((pollCount / 12) * 100, 100)}%` }} />
          </div>
        </div>
        <button onClick={reset} className="w-full text-xs text-muted-foreground hover:text-foreground text-center">Cancel</button>
      </div>
    );
  }

  // ── SENDING ──
  if (step === 'sending') {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-3">
        <RefreshCw size={28} className="animate-spin text-primary" />
        <p className="text-sm font-medium text-foreground">Sending payment request…</p>
      </div>
    );
  }

  // ── CONFIRM ──
  if (step === 'confirm' && selectedCustomer) {
    return (
      <div className="space-y-4">
        {/* Customer badge */}
        <div className="flex items-center justify-between gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2.5">
          <div className="flex items-center gap-2">
            <UserCheck size={16} className="text-primary flex-shrink-0" />
            <div>
              <p className="font-semibold text-foreground text-sm">{selectedCustomer.fullName}</p>
              {selectedCustomer.meterNumber && <p className="text-xs text-muted-foreground">Meter: {selectedCustomer.meterNumber}</p>}
            </div>
          </div>
          <button onClick={reset} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
            <X size={14} />
          </button>
        </div>

        {/* Bill balance */}
        {billLoading && <div className="text-xs text-muted-foreground animate-pulse text-center py-2">Checking your balance…</div>}
        {!billLoading && billBalance !== null && billBalance > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} className="text-amber-600 flex-shrink-0" />
              <span className="text-sm font-semibold text-amber-800">Outstanding Bill</span>
            </div>
            <span className="text-base font-black text-amber-800">GHC {billBalance.toFixed(2)}</span>
          </div>
        )}
        {!billLoading && billBalance === 0 && (
          <div className="bg-primary/5 border border-primary/15 rounded-xl px-4 py-2.5 flex items-center gap-2 text-sm text-primary">
            <CheckCircle size={13} /> No outstanding balance — all bills cleared.
          </div>
        )}

        {/* Amount */}
        <div>
          <Label className="text-sm font-medium">Amount (GHC) <span className="text-destructive">*</span></Label>
          <Input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" className="mt-1 text-lg font-bold" />
        </div>

        {/* Network + Phone */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-sm font-medium">Network</Label>
            <Select value={provider} onValueChange={v => setProvider(v as 'mtn' | 'vod' | 'tgo')}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mtn">MTN</SelectItem>
                <SelectItem value="vod">Vodafone</SelectItem>
                <SelectItem value="tgo">AirtelTigo</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-sm font-medium">MoMo Number <span className="text-destructive">*</span></Label>
            <Input value={momoPhone} onChange={e => setMomoPhone(e.target.value)} placeholder="0XX XXX XXXX" className="mt-1 font-mono" />
          </div>
        </div>

        <Button onClick={handlePay} className="w-full bg-primary text-primary-foreground font-bold py-3 flex items-center justify-center gap-2">
          <Smartphone size={16} /> Pay GHC {parseFloat(amount || '0').toFixed(2)} via MoMo
        </Button>
        <button onClick={reset} className="w-full text-xs text-muted-foreground hover:text-foreground text-center">← Back to search</button>
      </div>
    );
  }

  // ── SEARCH ──
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <Droplets size={16} className="text-primary" />
        <p className="text-sm font-semibold text-foreground">Search your name or meter number</p>
      </div>
      <div ref={searchRef} className="relative">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setShowDrop(true); }}
            onFocus={() => setShowDrop(true)}
            placeholder={loadedCustomers ? 'Search name or meter number…' : 'Loading…'}
            className="pl-9"
          />
        </div>
        {showDrop && filteredCustomers.length > 0 && (
          <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-xl overflow-hidden">
            <ul className="max-h-56 overflow-y-auto divide-y divide-border">
              {filteredCustomers.map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => selectCustomer(c)} className="w-full text-left px-4 py-3 hover:bg-primary/5 transition-colors flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground text-sm">{c.fullName}</p>
                      <p className="text-xs text-muted-foreground">{[c.meterNumber && `Meter: ${c.meterNumber}`, c.location].filter(Boolean).join(' · ')}</p>
                    </div>
                    <ChevronRight size={14} className="text-muted-foreground flex-shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {showDrop && searchQuery.trim().length > 1 && filteredCustomers.length === 0 && loadedCustomers && (
          <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-xl px-4 py-3 text-sm text-muted-foreground text-center">
            No customer found. Contact WATSAN office to register.
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground text-center">Only registered customers can pay online.</p>
    </div>
  );
}
