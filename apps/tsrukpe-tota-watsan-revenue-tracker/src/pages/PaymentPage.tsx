import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  submitPayment, getCustomers, getCustomerBill,
  initializeCharge, verifyPaystackPayment, submitPaystackOtp,
  GetCustomersOutputType,
} from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  CheckCircle, Printer, ClipboardList, Search, UserCheck, X,
  MapPin, Phone, Zap, MessageSquare, AlertCircle, UserPlus,
  Download, Receipt, Smartphone, Clock, RefreshCw, Copy,
} from 'lucide-react';
import { toast } from 'sonner';
import { getLogoBase64, printBanner, printBaseStyle, openPrintWindow } from '@/utils/printUtils';

type Customer = GetCustomersOutputType['customers'][0];

type BillInfo = {
  hasBill: boolean;
  amountDue?: number;
  amountPaid?: number;
  balance?: number;
  billStatus?: string;
  readingMonth?: string;
};

type SuccessData = {
  id: string; receiptNumber: string; fullName: string;
  amount: string; type: string; date: string; collectedBy: string; method: string;
  location: string; timestamp: string; smsSent: boolean; smsError?: string;
  billUpdated: boolean; billStatus?: string; billBalance?: number;
};

type MoMoState = 'idle' | 'sending' | 'waiting' | 'otp' | 'submitting_otp' | 'timeout';

const defaultForm = {
  amountPaid: '', paymentType: 'Monthly Water Bill', paymentMethod: 'Cash',
  paymentDate: new Date().toISOString().split('T')[0], collectedBy: '', notes: '',
};

async function printReceipt(s: SuccessData, formattedDateTime: string) {
  const logoSrc = await getLogoBase64();
  const balanceRow = s.billUpdated && s.billBalance !== undefined && s.billBalance > 0
    ? `<tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:8px 0;color:#666;font-size:13px;width:150px;">Balance Due</td>
        <td style="padding:8px 0;font-weight:700;font-size:13px;color:#c0392b;">GHC ${s.billBalance.toFixed(2)}</td>
       </tr>`
    : '';

  const rows = [
    ['Customer', s.fullName], ['Location', s.location || '—'],
    ['Amount Paid', `GHC ${s.amount}`], ['Payment Type', s.type],
    ['Payment Method', s.method], ['Collected By', s.collectedBy],
    ['Date & Time', formattedDateTime],
  ].map(([label, value]) => `
    <tr style="border-bottom:1px solid #e5e7eb;">
      <td style="padding:8px 0;color:#666;font-size:13px;width:150px;">${label}</td>
      <td style="padding:8px 0;font-weight:600;font-size:13px;">${value}</td>
    </tr>`).join('');

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Receipt #${s.receiptNumber}</title>
<style>${printBaseStyle()} body{max-width:520px;margin:0 auto;padding:28px 32px;}</style>
</head><body>
  <div class="watermark">WATSAN</div>
  ${printBanner(logoSrc)}
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
    <tr>
      <td><div style="font-size:15px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1.5px;">Payment Receipt</div></td>
      <td align="right" style="font-size:10px;color:#888;line-height:1.8;vertical-align:top;">
        <div style="font-weight:600;">Receipt #${s.receiptNumber}</div><div>${formattedDateTime}</div>
      </td>
    </tr>
  </table>
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;">
    <tbody>${rows}${balanceRow}</tbody>
  </table>
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;border-radius:6px;overflow:hidden;">
    <tr>
      <td style="background:#1e3a8a;padding:14px 16px;vertical-align:middle;border-radius:6px 0 0 6px;">
        <div style="color:#fff;font-size:12px;opacity:0.85;font-weight:500;">Total Amount Paid</div>
      </td>
      <td style="background:#1e3a8a;padding:14px 18px;text-align:right;vertical-align:middle;border-radius:0 6px 6px 0;white-space:nowrap;">
        <span style="color:#fff;font-size:22px;font-weight:900;">GHC ${s.amount}</span>
      </td>
    </tr>
  </table>
  <div style="border-top:1px solid #e5e7eb;padding-top:12px;text-align:center;font-size:10px;color:#aaa;line-height:1.8;">
    <p>Thank you for your payment.</p>
    <p>This is an official receipt from Tsrukpe-Tota Water &amp; Sanitation (WATSAN).</p>
  </div>
</body></html>`;
  openPrintWindow(html, 580, 820);
}

export default function PaymentPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<SuccessData | null>(null);
  const [form, setForm] = useState(defaultForm);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customersLoaded, setCustomersLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [billInfo, setBillInfo] = useState<BillInfo | null>(null);
  const [billLoading, setBillLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // MoMo / Paystack state
  const [momoPhone, setMomoPhone] = useState('');
  const [momoProvider, setMomoProvider] = useState<'mtn' | 'vod' | 'tgo'>('mtn');
  const [momoState, setMomoState] = useState<MoMoState>('idle');
  const [momoRef, setMomoRef] = useState('');
  const [momoDisplayText, setMomoDisplayText] = useState('');
  const [momoStatus, setMomoStatus] = useState('');
  const [otpValue, setOtpValue] = useState('');
  const [pollCount, setPollCount] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isMoMo = form.paymentMethod === 'Mobile Money';

  useEffect(() => {
    getCustomers({}).then((res) => { setCustomers(res.customers); setCustomersLoaded(true); });
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Cleanup polling on unmount
  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  const filteredCustomers = searchQuery.trim().length > 0
    ? customers.filter((c) => {
        const q = searchQuery.toLowerCase();
        return c.fullName?.toLowerCase().includes(q) || c.meterNumber?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q);
      })
    : [];

  const noResultsFound = customersLoaded && searchQuery.trim().length > 0 && filteredCustomers.length === 0;

  const selectCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    setPhoneNumber(c.phoneNumber ?? '');
    setMomoPhone(c.phoneNumber ?? '');
    setSearchQuery('');
    setShowDropdown(false);
    if (c.fullName) {
      setBillLoading(true);
      setBillInfo(null);
      getCustomerBill({ customerName: c.fullName })
        .then((res) => {
          setBillInfo(res);
          if (res.hasBill && res.balance && res.balance > 0) {
            setForm((f) => ({ ...f, amountPaid: res.balance!.toFixed(2) }));
          }
        }).catch(() => setBillInfo(null)).finally(() => setBillLoading(false));
    }
  };

  const clearCustomer = () => {
    setSelectedCustomer(null); setPhoneNumber(''); setMomoPhone('');
    setBillInfo(null); setForm(defaultForm); resetMoMo();
  };
  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const resetMoMo = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    setMomoState('idle'); setMomoRef(''); setMomoDisplayText(''); setMomoStatus(''); setOtpValue(''); setPollCount(0);
  };

  const completePayment = (reference: string, res: { verified: boolean; receiptNumber?: string; amount?: number; timestamp?: string; billUpdated?: boolean; billStatus?: string; billBalance?: number }) => {
    if (res.verified) {
      setMomoState('idle');
      setSuccess({
        id: reference,
        receiptNumber: res.receiptNumber ?? '',
        fullName: selectedCustomer?.fullName ?? '',
        amount: (res.amount ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 }),
        type: form.paymentType,
        date: (res.timestamp ?? new Date().toISOString()).split('T')[0],
        collectedBy: form.collectedBy || 'Paystack',
        method: 'Mobile Money (Paystack)',
        location: selectedCustomer?.location ?? '',
        timestamp: res.timestamp ?? new Date().toISOString(),
        smsSent: false,
        billUpdated: res.billUpdated ?? false,
        billStatus: res.billStatus,
        billBalance: res.billBalance,
      });
    }
  };

  // Poll Paystack for verification
  const startPolling = (reference: string) => {
    let attempts = 0;
    const MAX = 12; // 60 seconds

    pollRef.current = setInterval(async () => {
      attempts++;
      setPollCount(attempts);

      try {
        const res = await verifyPaystackPayment({
          reference,
          customerName: selectedCustomer?.fullName ?? '',
          customerLocation: selectedCustomer?.location ?? '',
          phoneNumber: momoPhone,
          paymentType: form.paymentType,
          collectedBy: form.collectedBy,
        });

        if (res.verified) {
          clearInterval(pollRef.current!);
          completePayment(reference, res);
        } else if (res.status === 'send_otp') {
          // Paystack needs OTP — pause polling and show OTP input
          clearInterval(pollRef.current!);
          setMomoState('otp');
        } else if (attempts >= MAX) {
          clearInterval(pollRef.current!);
          setMomoState('timeout');
        }
      } catch {
        if (attempts >= MAX) { clearInterval(pollRef.current!); setMomoState('timeout'); }
      }
    }, 5000);
  };

  const handleSubmitOtp = async () => {
    if (!otpValue.trim()) { toast.error('Please enter the OTP code.'); return; }
    setMomoState('submitting_otp');
    try {
      const res = await submitPaystackOtp({ otp: otpValue.trim(), reference: momoRef });
      if (!res.success) {
        toast.error(res.error ?? 'OTP failed. Please try again.', { duration: 8000 });
        setMomoState('otp');
        return;
      }
      // OTP accepted — now verify the transaction
      const verifyRes = await verifyPaystackPayment({
        reference: momoRef,
        customerName: selectedCustomer?.fullName ?? '',
        customerLocation: selectedCustomer?.location ?? '',
        phoneNumber: momoPhone,
        paymentType: form.paymentType,
        collectedBy: form.collectedBy,
      });
      if (verifyRes.verified) {
        completePayment(momoRef, verifyRes);
      } else {
        // Still processing — resume polling
        setMomoState('waiting');
        startPolling(momoRef);
      }
    } catch {
      toast.error('Network error. Please try again.');
      setMomoState('otp');
    }
  };

  const handleSendMoMoPrompt = async () => {
    if (!selectedCustomer) { toast.error('Please select a customer.'); return; }
    if (!form.amountPaid || parseFloat(form.amountPaid) <= 0) { toast.error('Enter a valid amount.'); return; }
    if (!momoPhone.trim()) { toast.error('Enter the customer MoMo phone number.'); return; }
    if (!form.collectedBy.trim()) { toast.error('Collected By is required.'); return; }

    setMomoState('sending');
    try {
      const res = await initializeCharge({
        amount: parseFloat(form.amountPaid),
        phone: momoPhone,
        provider: momoProvider,
        customerName: selectedCustomer.fullName ?? '',
        paymentType: form.paymentType,
      });

      if (!res.success || !res.reference) {
        const errMsg = res.error ?? 'Failed to send MoMo prompt. Please try again.';
        toast.error(errMsg, { duration: 8000 });
        setMomoState('idle');
        return;
      }

      setMomoRef(res.reference);
      setMomoStatus(res.status ?? '');
      setMomoDisplayText(res.displayText ?? 'MoMo prompt sent to customer phone');

      // If Paystack immediately requires OTP, show OTP input right away
      if (res.status === 'send_otp') {
        setMomoState('otp');
      } else {
        setMomoState('waiting');
        startPolling(res.reference);
      }
    } catch (err) {
      console.error('[MoMo] initializeCharge call failed:', err);
      toast.error('Network error. Could not reach payment server. Please try again.', { duration: 8000 });
      setMomoState('idle');
    }
  };

  // Manual submit (Cash / Bank Transfer)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) { toast.error('Please select a registered customer.'); return; }
    if (!form.amountPaid || parseFloat(form.amountPaid) <= 0) { toast.error('Enter a valid amount.'); return; }
    if (!form.collectedBy.trim()) { toast.error('Collected By is required.'); return; }
    setLoading(true);
    try {
      const res = await submitPayment({
        fullName: selectedCustomer.fullName ?? '',
        housePlotNumber: selectedCustomer.location ?? '',
        phoneNumber,
        amountPaid: parseFloat(form.amountPaid),
        paymentType: form.paymentType,
        paymentMethod: form.paymentMethod,
        paymentDate: form.paymentDate,
        collectedBy: form.collectedBy,
        notes: form.notes,
      });
      setSuccess({
        id: res.id, receiptNumber: res.receiptNumber,
        fullName: selectedCustomer.fullName ?? '',
        amount: parseFloat(form.amountPaid).toLocaleString('en-GH', { minimumFractionDigits: 2 }),
        type: form.paymentType, date: form.paymentDate,
        collectedBy: form.collectedBy, method: form.paymentMethod,
        location: selectedCustomer.location ?? '', timestamp: res.timestamp,
        smsSent: res.smsSent, smsError: res.smsError,
        billUpdated: res.billUpdated, billStatus: res.billStatus, billBalance: res.billBalance,
      });
    } catch { toast.error('Failed to submit payment. Please try again.'); }
    finally { setLoading(false); }
  };

  // ── Success screen ──────────────────────────────────────────────────────────
  if (success) {
    const formattedDateTime = new Date(success.timestamp).toLocaleString('en-GH', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
    return (
      <div className="min-h-screen bg-muted flex items-center justify-center px-4 py-10">
        <div className="bg-card rounded-2xl shadow-lg p-6 max-w-md w-full text-center border border-border">
          <div className="flex justify-center mb-3">
            <div className="bg-primary/10 rounded-full p-4"><CheckCircle size={44} className="text-primary" /></div>
          </div>
          <h2 className="text-xl font-bold text-foreground mb-1">Payment Recorded!</h2>
          <p className="text-muted-foreground mb-4 text-sm">Receipt generated successfully</p>

          {success.billUpdated && success.billStatus === 'Paid' && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-3 text-sm text-primary text-left">
              <CheckCircle size={14} className="flex-shrink-0" />
              <span>Bill marked as <strong>Fully Paid</strong> in the billing system.</span>
            </div>
          )}
          {success.billUpdated && success.billStatus === 'Partial' && success.billBalance !== undefined && (
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 mb-3 text-sm text-amber-700 text-left">
              <AlertCircle size={14} className="flex-shrink-0" />
              <span>Partial payment. Balance: <strong>GHC {success.billBalance.toFixed(2)}</strong></span>
            </div>
          )}
          {success.smsSent && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-3 text-sm text-primary text-left">
              <MessageSquare size={14} className="flex-shrink-0" />
              <span>SMS sent to <strong>{phoneNumber}</strong></span>
            </div>
          )}

          <div className="bg-muted rounded-xl p-4 text-left space-y-2.5 mb-5 border border-border">
            <Row label="Receipt No." value={`#${success.receiptNumber}`} highlight />
            <Row label="Customer" value={success.fullName} />
            <Row label="Location" value={success.location || '—'} />
            <Row label="Amount" value={`GHC ${success.amount}`} highlight />
            <Row label="Type" value={success.type} />
            <Row label="Method" value={success.method} />
            <Row label="Collected By" value={success.collectedBy} />
            <Row label="Date & Time" value={formattedDateTime} />
          </div>
          <div className="flex gap-2 mb-3">
            <Button variant="outline" size="sm" className="flex-1 flex items-center justify-center gap-1.5" onClick={() => printReceipt(success, formattedDateTime)}>
              <Printer size={14} /> Print
            </Button>
            <Button size="sm" className="flex-1 flex items-center justify-center gap-1.5 bg-primary text-primary-foreground" onClick={() => printReceipt(success, formattedDateTime)}>
              <Download size={14} /> Download PDF
            </Button>
          </div>
          <Button className="w-full bg-primary text-primary-foreground font-bold"
            onClick={() => { setSuccess(null); setSelectedCustomer(null); setForm(defaultForm); setPhoneNumber(''); setBillInfo(null); resetMoMo(); }}>
            New Payment
          </Button>
          <button onClick={() => navigate('/records')} className="mt-3 text-sm text-primary hover:underline flex items-center gap-1 mx-auto">
            <ClipboardList size={13} /> View all payment records
          </button>
        </div>
      </div>
    );
  }

  // ── Main form ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Collect Revenue</h2>
          <p className="text-muted-foreground text-sm mt-1">Only registered customers can make payments.</p>
        </div>

        {/* MoMo Reference Card */}
        <div className="bg-card border border-border rounded-2xl p-4 mb-5 flex items-center gap-4 shadow-sm">
          <div className="w-10 h-10 rounded-full bg-yellow-400 flex items-center justify-center flex-shrink-0 shadow">
            <Smartphone size={18} className="text-yellow-900" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">MTN MoMo (Manual Fallback)</p>
            <p className="font-bold text-foreground text-base tracking-widest font-mono">0539429110</p>
            <p className="text-xs text-muted-foreground">Obed Kweku Banson</p>
          </div>
          <button
            onClick={() => { navigator.clipboard.writeText('0539429110'); toast.success('Number copied!'); }}
            className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            title="Copy number"
          >
            <Copy size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Select */}
          <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
            <h3 className="font-bold text-foreground text-base">1. Select Registered Customer</h3>

            {selectedCustomer ? (
              <div>
                <div className="flex items-start justify-between gap-3 bg-primary/5 border border-primary/20 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 rounded-full p-2 mt-0.5"><UserCheck size={18} className="text-primary" /></div>
                    <div>
                      <p className="font-bold text-foreground">{selectedCustomer.fullName}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                        {selectedCustomer.location && <span className="flex items-center gap-1"><MapPin size={10} />{selectedCustomer.location}</span>}
                        {selectedCustomer.phoneNumber && <span className="flex items-center gap-1"><Phone size={10} />{selectedCustomer.phoneNumber}</span>}
                        {selectedCustomer.meterNumber && <span className="flex items-center gap-1"><Zap size={10} />Meter: {selectedCustomer.meterNumber}</span>}
                      </div>
                      <span className={`inline-block mt-1.5 text-xs px-2 py-0.5 rounded-full font-medium ${selectedCustomer.status === 'Active' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                        {selectedCustomer.connectionType} · {selectedCustomer.status}
                      </span>
                    </div>
                  </div>
                  <button type="button" onClick={clearCustomer} className="p-1 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0">
                    <X size={16} />
                  </button>
                </div>

                {billLoading && (
                  <div className="mt-3 bg-muted rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
                    <Receipt size={14} /> Checking outstanding balance...
                  </div>
                )}
                {!billLoading && billInfo?.hasBill && billInfo.balance !== undefined && billInfo.balance > 0 && (
                  <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-amber-800">Outstanding Balance</p>
                        <p className="text-xs text-amber-700 mt-0.5">
                          {billInfo.billStatus === 'Partial' ? 'Partial payment made. Remaining: ' : 'Unpaid bill. Amount due: '}
                          {billInfo.readingMonth && `(${new Date(billInfo.readingMonth + 'T00:00:00').toLocaleDateString('en-GH', { month: 'long', year: 'numeric' })})`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-lg font-black text-amber-800">GHC {billInfo.balance.toFixed(2)}</p>
                    </div>
                  </div>
                )}
                {!billLoading && billInfo && !billInfo.hasBill && (
                  <div className="mt-3 bg-primary/5 border border-primary/15 rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-primary">
                    <CheckCircle size={14} className="flex-shrink-0" />
                    No outstanding balance — all bills cleared.
                  </div>
                )}
              </div>
            ) : (
              <div ref={searchRef} className="relative">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                    onFocus={() => setShowDropdown(true)}
                    placeholder={customersLoaded ? `Search ${customers.length} registered customers...` : 'Loading customers...'}
                    className="pl-9"
                  />
                </div>
                {showDropdown && searchQuery.trim().length > 0 && filteredCustomers.length > 0 && (
                  <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                    <ul className="max-h-56 overflow-y-auto">
                      {filteredCustomers.map((c) => (
                        <li key={c.id}>
                          <button type="button" onClick={() => selectCustomer(c)} className="w-full text-left px-4 py-3 hover:bg-primary/5 transition-colors border-b border-border last:border-0">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="font-semibold text-foreground text-sm">{c.fullName}</p>
                                <div className="flex gap-x-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                                  {c.location && <span>{c.location}</span>}
                                  {c.meterNumber && <span>· {c.meterNumber}</span>}
                                  {c.phoneNumber && <span>· {c.phoneNumber}</span>}
                                </div>
                              </div>
                              <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${c.status === 'Active' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                {c.status}
                              </span>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {noResultsFound && !selectedCustomer && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                <AlertCircle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-amber-800">Customer not found in the system</p>
                  <p className="text-xs text-amber-700 mt-0.5">Only registered customers can make payments. Please register this customer first.</p>
                  <Button type="button" size="sm" className="mt-3 bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5" onClick={() => navigate('/customers')}>
                    <UserPlus size={13} /> Register Customer
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Payment Details */}
          {selectedCustomer && (
            <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
              <h3 className="font-bold text-foreground text-base">2. Payment Details</h3>
              <div>
                <Label className="text-sm font-medium">
                  Amount (GHC) <span className="text-destructive">*</span>
                  {billInfo?.hasBill && billInfo.balance && billInfo.balance > 0 && (
                    <span className="ml-2 text-xs text-amber-600 font-normal">(Balance owed: GHC {billInfo.balance.toFixed(2)})</span>
                  )}
                </Label>
                <Input type="number" min="0" step="0.01" value={form.amountPaid} onChange={(e) => set('amountPaid', e.target.value)} placeholder="0.00" className="mt-1 text-lg font-semibold" />
              </div>
              <div>
                <Label className="text-sm font-medium">Payment Type <span className="text-destructive">*</span></Label>
                <Select value={form.paymentType} onValueChange={(v) => set('paymentType', v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Monthly Water Bill">Water Bill</SelectItem>
                    <SelectItem value="New Connection Fee">New Connection Fee</SelectItem>
                    <SelectItem value="Reconnection Fee">Reconnection Fee</SelectItem>
                    <SelectItem value="Sanitation Levy">Sanitation Levy</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Payment Method <span className="text-destructive">*</span></Label>
                <Select value={form.paymentMethod} onValueChange={(v) => { set('paymentMethod', v); resetMoMo(); }}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Mobile Money">Mobile Money (Paystack)</SelectItem>
                    <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* MoMo fields */}
              {isMoMo && (
                <div className="space-y-3 bg-muted/50 rounded-xl p-4 border border-border">
                  <p className="text-xs font-bold text-primary uppercase tracking-wide flex items-center gap-1.5">
                    <Smartphone size={12} /> Paystack MoMo — Customer will get a prompt on their phone
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-sm font-medium">Network</Label>
                      <Select value={momoProvider} onValueChange={(v) => setMomoProvider(v as 'mtn' | 'vod' | 'tgo')}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mtn">MTN</SelectItem>
                          <SelectItem value="vod">Vodafone</SelectItem>
                          <SelectItem value="tgo">AirtelTigo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">MoMo Phone Number</Label>
                      <Input value={momoPhone} onChange={(e) => setMomoPhone(e.target.value)} placeholder="e.g. 0551234987" className="mt-1 font-mono" />
                    </div>
                  </div>
                </div>
              )}

              {!isMoMo && (
                <div>
                  <Label className="text-sm font-medium">Payment Date <span className="text-destructive">*</span></Label>
                  <Input type="date" value={form.paymentDate} onChange={(e) => set('paymentDate', e.target.value)} className="mt-1" />
                </div>
              )}
              <div>
                <Label className="text-sm font-medium">Collected By <span className="text-destructive">*</span></Label>
                <Input value={form.collectedBy} onChange={(e) => set('collectedBy', e.target.value)} placeholder="Staff name" className="mt-1" />
              </div>
              {!isMoMo && (
                <div>
                  <Label className="text-sm font-medium">Notes (Optional)</Label>
                  <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Additional remarks..." className="mt-1 resize-none" rows={3} />
                </div>
              )}
            </div>
          )}

          {/* MoMo Prompt Status */}
          {selectedCustomer && isMoMo && momoState === 'waiting' && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
              {momoStatus === 'pay_offline' ? (
                /* Manual USSD flow — customer must dial themselves */
                <>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                      <Smartphone size={20} className="text-amber-700" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground text-sm">Customer must complete payment manually</p>
                      <p className="text-xs text-muted-foreground mt-0.5">No automatic prompt was sent — the customer needs to dial the USSD code on their phone.</p>
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
                    <p className="text-xs font-bold text-amber-800 uppercase tracking-wide">Instructions for customer:</p>
                    <p className="text-sm font-semibold text-amber-900">{momoDisplayText || (momoProvider === 'mtn' ? 'Dial *170# → My Approvals → Approve payment' : momoProvider === 'vod' ? 'Dial *110# → Pay Bill → Approve payment' : 'Dial *110# → Approve payment')}</p>
                  </div>
                </>
              ) : (
                /* Auto USSD prompt sent */
                <div className="flex items-center gap-3">
                  <div className="relative flex-shrink-0">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Smartphone size={20} className="text-primary" />
                    </div>
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-green-500 rounded-full animate-ping" />
                  </div>
                  <div>
                    <p className="font-bold text-foreground text-sm">Prompt sent to customer's phone!</p>
                    <p className="text-xs text-muted-foreground">{momoDisplayText || 'Customer should see a USSD prompt — ask them to enter their MoMo PIN to approve.'}</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock size={12} className="animate-pulse" />
                <span>Waiting for payment confirmation… ({pollCount * 5}s / 60s)</span>
              </div>
              <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{ width: `${Math.min((pollCount / 12) * 100, 100)}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">Ref: <span className="font-mono">{momoRef}</span></p>
            </div>
          )}

          {/* OTP Entry */}
          {selectedCustomer && isMoMo && (momoState === 'otp' || momoState === 'submitting_otp') && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <MessageSquare size={20} className="text-primary" />
                </div>
                <div>
                  <p className="font-bold text-foreground text-sm">Enter the OTP sent to customer's phone</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Paystack sent a code via SMS to <span className="font-mono font-semibold">{momoPhone}</span>. Ask the customer to share the code with you.
                  </p>
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                <p className="text-xs text-amber-800 font-medium">📱 The customer received an SMS like:<br />
                  <span className="font-mono">"Enter code XXXXXX to pay GHS {form.amountPaid} to Tsrukpe Tota Water and Sanitation"</span>
                </p>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">OTP / Token Code</Label>
                <Input
                  value={otpValue}
                  onChange={(e) => setOtpValue(e.target.value)}
                  placeholder="Enter the 6-digit code"
                  className="text-center text-2xl font-mono font-bold tracking-[0.5em] h-14"
                  maxLength={8}
                  disabled={momoState === 'submitting_otp'}
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmitOtp()}
                />
              </div>
              <Button
                onClick={handleSubmitOtp}
                disabled={momoState === 'submitting_otp' || !otpValue.trim()}
                className="w-full bg-primary text-primary-foreground font-bold flex items-center justify-center gap-2"
              >
                {momoState === 'submitting_otp'
                  ? <><RefreshCw size={16} className="animate-spin" /> Verifying...</>
                  : <><CheckCircle size={16} /> Confirm Payment</>}
              </Button>
              <p className="text-xs text-muted-foreground text-center">Ref: <span className="font-mono">{momoRef}</span></p>
            </div>
          )}

          {selectedCustomer && isMoMo && momoState === 'timeout' && (
            <div className="bg-card border border-destructive/30 rounded-2xl p-5 space-y-3">
              <div className="flex items-start gap-3">
                <AlertCircle size={20} className="text-destructive flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-foreground text-sm">Payment not confirmed</p>
                  <p className="text-xs text-muted-foreground mt-0.5">The customer did not complete the MoMo prompt in time. You can resend the prompt or collect payment manually.</p>
                </div>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={resetMoMo} className="flex items-center gap-1.5">
                <RefreshCw size={13} /> Try Again
              </Button>
            </div>
          )}

          {/* Action Buttons */}
          {selectedCustomer && isMoMo && momoState === 'idle' && !['otp', 'submitting_otp'].includes(momoState) && (
            <Button
              type="button"
              onClick={handleSendMoMoPrompt}
              disabled={momoState !== 'idle'}
              className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl text-base flex items-center justify-center gap-2"
            >
              <Smartphone size={18} /> Send MoMo Prompt to Customer
            </Button>
          )}

          {selectedCustomer && isMoMo && momoState === 'sending' && (
            <Button disabled className="w-full py-4 rounded-xl text-base flex items-center justify-center gap-2">
              <RefreshCw size={16} className="animate-spin" /> Sending prompt...
            </Button>
          )}

          {selectedCustomer && !isMoMo && (
            <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl text-base">
              {loading ? 'Recording...' : 'Record Payment & Generate Receipt'}
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}

function Row({ label, value, highlight }: { label: string; value?: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between items-center text-sm border-b border-border pb-2 last:border-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${highlight ? 'text-primary' : 'text-foreground'}`}>{value || '—'}</span>
    </div>
  );
}
