import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  submitPayment, getCustomers, getCustomerBill,
  initializeCharge, verifyPaystackPayment,
  sendDisconnectionOtp,
  GetCustomersOutputType,
} from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import {
  CheckCircle, Printer, ClipboardList, Search, UserCheck, X,
  MapPin, Phone, Zap, MessageSquare, AlertCircle, UserPlus,
  Download, Receipt, ExternalLink, Loader2, WifiOff, RefreshCw, ShieldCheck, Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { getLogoBase64, printBanner, printBaseStyle, openPrintWindow } from '@/utils/printUtils';

type Customer = GetCustomersOutputType['customers'][0];
type BillInfo = { hasBill: boolean; amountDue?: number; balance?: number; billStatus?: string; readingMonth?: string; billCount?: number; oldestMonth?: string; };
const RECONNECTION_FEE = 50;
type SuccessData = {
  id: string; receiptNumber: string; fullName: string; amount: string;
  type: string; date: string; collectedBy: string; method: string;
  location: string; timestamp: string; smsSent: boolean;
  billUpdated: boolean; billStatus?: string; billBalance?: number;
  customerReactivated?: boolean;
  debtPaid?: number; reconnectionFeePaid?: number; reconnectionReceiptNumber?: string;
  creditBalance?: number;
};

const SESSION_KEY = 'watsan_pending_payment';

const defaultForm = {
  amountPaid: '', paymentType: 'Monthly Water Bill', paymentMethod: 'Cash',
  paymentDate: new Date().toISOString().split('T')[0], collectedBy: '', notes: '',
};

async function printReceipt(s: SuccessData, formattedDateTime: string) {
  const logoSrc = await getLogoBase64();
  const balanceRow = s.billUpdated && s.billBalance !== undefined && s.billBalance > 0
    ? `<tr style="border-bottom:1px solid #e5e7eb;"><td style="padding:8px 0;color:#666;font-size:13px;width:150px;">Balance Due</td><td style="padding:8px 0;font-weight:700;font-size:13px;color:#c0392b;">GHC ${s.billBalance.toFixed(2)}</td></tr>`
    : '';
  const breakdownSection = s.debtPaid !== undefined && s.reconnectionFeePaid !== undefined && s.debtPaid > 0
    ? `<div style="background:#fff8f8;border:1px solid #fde8e8;border-radius:6px;padding:10px 14px;margin-bottom:14px;"><div style="font-size:10px;font-weight:700;color:#999;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">Payment Breakdown</div><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:12px;color:#666;padding:2px 0;">Outstanding Bill Debt Cleared</td><td style="font-size:12px;font-weight:700;text-align:right;color:#c0392b;">GHC ${s.debtPaid.toFixed(2)}</td></tr><tr><td style="font-size:12px;color:#666;padding:5px 0 2px;border-top:1px dashed #fde8e8;">Reconnection Fee</td><td style="font-size:12px;font-weight:700;text-align:right;color:#c0392b;padding-top:5px;border-top:1px dashed #fde8e8;">GHC ${s.reconnectionFeePaid!.toFixed(2)}</td></tr></table></div>`
    : '';
  const rows = [
    ['Customer', s.fullName, false], ['Location', s.location || '—', false],
    ['Amount Paid', `GHC ${s.amount}`, true], ['Payment Type', s.type, false],
    ['Payment Method', s.method, false], ['Collected By', s.collectedBy, false],
    ['Date & Time', formattedDateTime, false],
  ].map(([l, v, blue]) => `<tr style="border-bottom:1px solid #e5e7eb;"><td style="padding:8px 0;color:#666;font-size:13px;width:150px;">${l}</td><td style="padding:8px 0;font-weight:${blue ? '700' : '600'};font-size:13px;${blue ? 'color:#1e3a8a;' : ''}">${v}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Receipt #${s.receiptNumber}</title>
<style>${printBaseStyle()} body{max-width:520px;margin:0 auto;padding:28px 32px;}</style></head><body>
<div class="watermark">WATSAN</div>${printBanner(logoSrc)}
<table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;"><tr>
  <td><div style="font-size:15px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1.5px;">Payment Receipt</div></td>
  <td align="right" style="font-size:10px;color:#888;line-height:1.8;vertical-align:top;"><div style="font-weight:600;">Receipt #${s.receiptNumber}</div><div>${formattedDateTime}</div></td>
</tr></table>
<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;"><tbody>${rows}${balanceRow}</tbody></table>
${breakdownSection}<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;border-radius:6px;overflow:hidden;"><tr>
  <td style="background:#1e3a8a;padding:14px 16px;vertical-align:middle;border-radius:6px 0 0 6px;"><div style="color:#fff;font-size:12px;opacity:0.85;font-weight:500;">Total Amount Paid</div></td>
  <td style="background:#1e3a8a;padding:14px 18px;text-align:right;vertical-align:middle;border-radius:0 6px 6px 0;white-space:nowrap;"><span style="color:#fff;font-size:22px;font-weight:900;">GHC ${s.amount}</span></td>
</tr></table>
<div style="border-top:1px solid #e5e7eb;padding-top:12px;text-align:center;font-size:10px;color:#aaa;line-height:1.8;">
  <p>Thank you for your payment.</p><p>This is an official receipt from Tsrukpe-Tota Water &amp; Sanitation (WATSAN).</p>
</div></body></html>`;
  openPrintWindow(html, 580, 820);
}

export default function PaymentPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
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
  const [redirecting, setRedirecting] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const isMoMo = form.paymentMethod === 'Mobile Money';

  // Load customers — then auto-select if ?customer= param is present
  useEffect(() => {
    getCustomers({}).then(r => {
      setCustomers(r.customers);
      setCustomersLoaded(true);
      const preselect = searchParams.get('customer');
      if (preselect) {
        const match = r.customers.find(
          c => c.fullName?.toLowerCase() === preselect.toLowerCase()
        );
        if (match) selectCustomerFn(match, r.customers);
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  // Handle Paystack callback — check for ?ref= in URL
  useEffect(() => {
    const ref = searchParams.get('ref');
    if (!ref) return;

    // Try to restore session from URL params first (works across browser contexts / PWA Chrome Custom Tabs)
    let customerName = '';
    let customerLocation = '';
    let phone = '';
    let paymentType = '';
    let collectedBy = '';

    const urlSession = searchParams.get('s');
    if (urlSession) {
      try {
        const decoded = JSON.parse(atob(decodeURIComponent(urlSession)));
        customerName = decoded.cn ?? '';
        customerLocation = decoded.cl ?? '';
        paymentType = decoded.pt ?? '';
        phone = decoded.ph ?? '';
        collectedBy = decoded.cb ?? '';
      } catch { /* fall through to localStorage */ }
    }

    // Fallback: try localStorage (works when same browser context)
    if (!customerName) {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        try {
          const session = JSON.parse(raw);
          customerName = session.customer?.fullName ?? '';
          customerLocation = session.customer?.location ?? '';
          phone = session.phone ?? '';
          paymentType = session.form?.paymentType ?? '';
          collectedBy = session.form?.collectedBy ?? '';
        } catch { /* ignore */ }
      }
    }

    // Clean up stored session
    localStorage.removeItem(SESSION_KEY);

    if (!customerName) {
      toast.error('Could not restore payment session. Please try again.');
      return;
    }

    setVerifying(true);
    verifyPaystackPayment({
      reference: ref,
      customerName,
      customerLocation,
      phoneNumber: phone,
      paymentType: paymentType || 'Monthly Water Bill',
      collectedBy,
    }).then(res => {
      if (res.verified) {
        setSuccess({
          id: ref,
          receiptNumber: res.receiptNumber ?? '',
          fullName: customerName,
          amount: (res.amount ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 }),
          type: paymentType || 'Monthly Water Bill',
          date: (res.timestamp ?? new Date().toISOString()).split('T')[0],
          collectedBy: collectedBy || 'Paystack',
          method: 'Mobile Money (Paystack)',
          location: customerLocation,
          timestamp: res.timestamp ?? new Date().toISOString(),
          smsSent: false,
          billUpdated: res.billUpdated ?? false,
          billStatus: res.billStatus,
          billBalance: res.billBalance,
          customerReactivated: res.customerReactivated,
          debtPaid: res.debtPaid,
          reconnectionFeePaid: res.reconnectionFeePaid,
          reconnectionReceiptNumber: res.reconnectionReceiptNumber,
        });
      } else {
        toast.error(`Payment not confirmed. Status: ${res.status}. Please try again.`, { duration: 8000 });
      }
    }).catch(() => {
      toast.error('Could not verify payment. Please contact support with your reference: ' + ref, { duration: 10000 });
    }).finally(() => setVerifying(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredCustomers = searchQuery.trim().length > 0
    ? customers.filter(c => {
        const q = searchQuery.toLowerCase();
        return c.fullName?.toLowerCase().includes(q) || c.meterNumber?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || (c as any).areaCode?.toLowerCase().includes(q);
      })
    : [];

  const noResultsFound = customersLoaded && searchQuery.trim().length > 0 && filteredCustomers.length === 0;

  const selectCustomerFn = (c: Customer, _customers?: Customer[]) => {
    setSelectedCustomer(c);
    setPhoneNumber(c.phoneNumber ?? '');
    setSearchQuery('');
    setShowDropdown(false);
    if (c.fullName) {
      setBillLoading(true);
      setBillInfo(null);
      getCustomerBill({ customerName: c.fullName })
        .then(res => {
          setBillInfo(res);
          if (c.status === 'Disconnected') {
            const outstandingDebt = res.hasBill && res.balance && res.balance > 0 ? res.balance : 0;
            if (outstandingDebt > 0) {
              // System-disconnected (has outstanding bills) — debt + GHC 50 reconnection fee via Cash with OTP
              setForm(f => ({
                ...f,
                paymentType: 'Reconnection Payment',
                paymentMethod: 'Cash',
                amountPaid: (outstandingDebt + RECONNECTION_FEE).toFixed(2),
              }));
            } else {
              // Staff-registered as Disconnected — no fee, normal payment reactivates account
              setForm(f => ({
                ...f,
                paymentType: 'Monthly Water Bill',
                paymentMethod: 'Cash',
                amountPaid: '',
              }));
            }
          } else if (res.hasBill && res.balance && res.balance > 0) {
            setForm(f => ({ ...f, amountPaid: res.balance!.toFixed(2) }));
          }
        }).catch(() => setBillInfo(null)).finally(() => setBillLoading(false));
    }
  };

  const selectCustomer = (c: Customer) => selectCustomerFn(c);

  const clearCustomer = () => {
    setSelectedCustomer(null); setPhoneNumber('');
    setBillInfo(null); setForm(defaultForm);
    setOtpSent(false); setOtpCode(''); setOtpVerified(false);
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handlePayWithPaystack = async () => {
    if (!selectedCustomer) { toast.error('Please select a customer.'); return; }
    if (!form.amountPaid || parseFloat(form.amountPaid) <= 0) { toast.error('Enter a valid amount.'); return; }
    if (!form.collectedBy.trim()) { toast.error('Collected By is required.'); return; }
    // Prevent overpayment on water bill
    if (form.paymentType === 'Monthly Water Bill' && billInfo?.hasBill && billInfo.balance && billInfo.balance > 0) {
      if (parseFloat(form.amountPaid) > billInfo.balance) {
        toast.error(`Amount exceeds outstanding balance of GHC ${billInfo.balance.toFixed(2)}. Please enter exact or lower amount.`);
        return;
      }
    }

    // Save session before redirect
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      customer: selectedCustomer,
      form,
      phone: phoneNumber,
    }));

    setRedirecting(true);
    try {
      const res = await initializeCharge({
        amount: parseFloat(form.amountPaid),
        customerName: selectedCustomer.fullName ?? '',
        paymentType: form.paymentType,
        phone: phoneNumber,
        collectedBy: form.collectedBy,
        customerLocation: selectedCustomer.location ?? '',
      });

      if (!res.success || !res.authorizationUrl) {
        toast.error(res.error ?? 'Failed to initialize payment. Please try again.', { duration: 8000 });
        setRedirecting(false);
        return;
      }

      // Redirect to Paystack hosted page
      window.location.href = res.authorizationUrl;
    } catch {
      toast.error('Network error. Could not reach payment server. Please try again.', { duration: 8000 });
      setRedirecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) { toast.error('Please select a registered customer.'); return; }
    if (!form.amountPaid || parseFloat(form.amountPaid) <= 0) { toast.error('Enter a valid amount.'); return; }
    if (!form.collectedBy.trim()) { toast.error('Collected By is required.'); return; }
    // Prevent overpayment on water bill
    if (form.paymentType === 'Monthly Water Bill' && billInfo?.hasBill && billInfo.balance && billInfo.balance > 0) {
      if (parseFloat(form.amountPaid) > billInfo.balance) {
        toast.error(`Amount exceeds outstanding balance of GHC ${billInfo.balance.toFixed(2)}. Please enter exact or lower amount.`);
        return;
      }
    }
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
        smsSent: res.smsSent,
        billUpdated: res.billUpdated, billStatus: res.billStatus, billBalance: res.billBalance,
        customerReactivated: res.customerReactivated,
        creditBalance: res.creditBalance,
      });
    } catch { toast.error('Failed to submit payment. Please try again.'); }
    finally { setLoading(false); }
  };

  // ── Verifying (after Paystack redirect back) ───────────────────────────────
  if (verifying) {
    return (
      <div className="min-h-screen bg-muted flex items-center justify-center px-4">
        <div className="bg-card rounded-2xl shadow-lg p-8 max-w-sm w-full text-center border border-border space-y-4">
          <div className="flex justify-center">
            <div className="bg-primary/10 rounded-full p-4">
              <Loader2 size={36} className="text-primary animate-spin" />
            </div>
          </div>
          <h2 className="text-lg font-bold text-foreground">Verifying Payment…</h2>
          <p className="text-sm text-muted-foreground">Please wait while we confirm your payment with Paystack.</p>
        </div>
      </div>
    );
  }

  // ── Success ────────────────────────────────────────────────────────────────
  if (success) {
    const fmt = new Date(success.timestamp).toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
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
          {success.debtPaid !== undefined && success.reconnectionFeePaid !== undefined && (
            <div className="bg-muted border border-border rounded-xl px-4 py-3 mb-3 text-left space-y-1.5">
              <p className="text-xs font-bold text-foreground uppercase tracking-wide">Payment Breakdown</p>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Outstanding Bill Debt Cleared</span>
                <span className="font-semibold text-destructive">GHC {success.debtPaid.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs border-t border-border pt-1.5">
                <span className="text-muted-foreground">Reconnection Fee</span>
                <span className="font-semibold text-destructive">GHC {success.reconnectionFeePaid.toFixed(2)}</span>
              </div>
            </div>
          )}
          {success.creditBalance !== undefined && success.creditBalance > 0 && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 mb-3 text-sm text-emerald-700 text-left">
              <CheckCircle size={14} className="flex-shrink-0" />
              <span>Credit balance on account: <strong>GHC {success.creditBalance.toFixed(2)}</strong></span>
            </div>
          )}
          {success.customerReactivated && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-3 text-sm text-primary text-left">
              <RefreshCw size={14} className="flex-shrink-0" />
              <span>Customer account <strong>reactivated</strong> — all debts cleared &amp; reconnection fee paid!</span>
            </div>
          )}
          {success.smsSent && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-3 text-sm text-primary text-left">
              <MessageSquare size={14} className="flex-shrink-0" />
              <span>SMS receipt sent to customer</span>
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
            <Row label="Date & Time" value={fmt} />
          </div>
          <div className="flex gap-2 mb-3">
            <Button variant="outline" size="sm" className="flex-1 flex items-center justify-center gap-1.5" onClick={() => printReceipt(success, fmt)}>
              <Printer size={14} /> Print
            </Button>
            <Button size="sm" className="flex-1 flex items-center justify-center gap-1.5 bg-primary text-primary-foreground" onClick={() => printReceipt(success, fmt)}>
              <Download size={14} /> Download PDF
            </Button>
          </div>
          <Button className="w-full bg-primary text-primary-foreground font-bold"
            onClick={() => { setSuccess(null); setSelectedCustomer(null); setForm(defaultForm); setPhoneNumber(''); setBillInfo(null); setOtpSent(false); setOtpCode(''); setOtpVerified(false); }}>
            New Payment
          </Button>
          <button onClick={() => navigate('/records')} className="mt-3 text-sm text-primary hover:underline flex items-center gap-1 mx-auto">
            <ClipboardList size={13} /> View all payment records
          </button>
        </div>
      </div>
    );
  }

  // ── Main form ──────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Collect Revenue</h2>
          <p className="text-muted-foreground text-sm mt-1">Only registered customers can make payments.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Customer */}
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
                      {(selectedCustomer as any).creditBalance > 0 && (
                        <span className="inline-block mt-1.5 ml-1.5 text-xs px-2 py-0.5 rounded-full font-medium bg-emerald-100 text-emerald-700">
                          Credit: GHC {Number((selectedCustomer as any).creditBalance).toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                  <button type="button" onClick={clearCustomer} className="p-1 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0">
                    <X size={16} />
                  </button>
                </div>
                {/* Disconnection banner */}
                {selectedCustomer.status === 'Disconnected' && (
                  billLoading ? (
                    <div className="mt-3 bg-muted rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
                      <Loader2 size={14} className="animate-spin" /> Checking account status...
                    </div>
                  ) : billInfo && (billInfo.balance ?? 0) > 0 ? (
                    /* ── System-disconnected: has outstanding debt → debt + GHC 50 fee ── */
                    <div className="mt-3 bg-destructive/5 border border-destructive/30 rounded-xl overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-3 bg-destructive/10 border-b border-destructive/20">
                        <WifiOff size={15} className="text-destructive flex-shrink-0" />
                        <p className="text-sm font-bold text-destructive">Account Disconnected — Outstanding Balance + Reconnection Fee</p>
                      </div>
                      <div className="p-4 space-y-3">
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          This customer was disconnected due to overdue bills. One payment clears the debt <strong>and</strong> pays the reconnection fee — split automatically by the system.
                        </p>
                        <div className="bg-card border border-border rounded-lg overflow-hidden">
                          <div className="px-3 py-2 bg-muted border-b border-border">
                            <p className="text-xs font-bold text-foreground uppercase tracking-wide">What the Customer Owes</p>
                          </div>
                          <div className="divide-y divide-border">
                            <div className="flex items-center justify-between px-3 py-3">
                              <div>
                                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                  <span className="bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex-shrink-0 flex items-center justify-center font-bold text-[9px]">1</span>
                                  Outstanding Water Bill Debt
                                  {billInfo.billCount && billInfo.billCount > 1 && (
                                    <span className="text-[10px] text-muted-foreground font-normal">({billInfo.billCount} bills)</span>
                                  )}
                                </p>
                                {billInfo.oldestMonth && (
                                  <p className="text-[10px] text-muted-foreground mt-0.5 ml-5">From {billInfo.oldestMonth} onwards</p>
                                )}
                              </div>
                              <span className="text-base font-black text-destructive ml-4">GHC {billInfo.balance!.toFixed(2)}</span>
                            </div>
                            <div className="flex items-center justify-between px-3 py-3">
                              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <span className="bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex-shrink-0 flex items-center justify-center font-bold text-[9px]">2</span>
                                Reconnection Fee (Fixed)
                              </p>
                              <span className="text-base font-black text-destructive ml-4">GHC {RECONNECTION_FEE}.00</span>
                            </div>
                            <div className="flex items-center justify-between px-3 py-3 bg-destructive/5">
                              <div>
                                <p className="text-sm font-bold text-foreground">Total to Pay</p>
                                <p className="text-[10px] text-muted-foreground mt-0.5">Pre-filled in the form below</p>
                              </div>
                              <span className="text-xl font-black text-destructive ml-4">
                                GHC {(billInfo.balance! + RECONNECTION_FEE).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-lg px-3 py-2">
                          <CheckCircle size={13} className="text-primary flex-shrink-0" />
                          <p className="text-xs text-primary font-medium">Account will be <strong>automatically reactivated</strong> once payment is confirmed</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* ── Staff-registered as Disconnected: no debt, no reconnection fee ── */
                    <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-3 bg-amber-100 border-b border-amber-200">
                        <WifiOff size={15} className="text-amber-700 flex-shrink-0" />
                        <p className="text-sm font-bold text-amber-800">Account Marked as Disconnected — No Outstanding Balance</p>
                      </div>
                      <div className="p-4 space-y-3">
                        <p className="text-xs text-amber-800 leading-relaxed">
                          This account was manually set as <strong>Disconnected</strong> during registration. There is no outstanding debt, so <strong>no reconnection fee applies</strong>.
                        </p>
                        <div className="bg-white border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between">
                          <span className="text-xs font-semibold text-amber-800">Outstanding Balance</span>
                          <span className="text-sm font-bold text-green-700">None ✓</span>
                        </div>
                        <div className="bg-white border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between">
                          <span className="text-xs font-semibold text-amber-800">Reconnection Fee</span>
                          <span className="text-sm font-bold text-green-700">Not applicable ✓</span>
                        </div>
                        <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-lg px-3 py-2">
                          <CheckCircle size={13} className="text-primary flex-shrink-0" />
                          <p className="text-xs text-primary font-medium">Process a normal payment below and the account will be <strong>automatically reactivated</strong></p>
                        </div>
                      </div>
                    </div>
                  )
                )}

                {/* Outstanding balance — active customers only */}
                {selectedCustomer.status !== 'Disconnected' && billLoading && (
                  <div className="mt-3 bg-muted rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
                    <Receipt size={14} /> Checking outstanding balance...
                  </div>
                )}
                {selectedCustomer.status !== 'Disconnected' && !billLoading && billInfo?.hasBill && billInfo.balance !== undefined && billInfo.balance > 0 && (
                  <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-amber-800">
                          {billInfo.billCount && billInfo.billCount > 1
                            ? `Outstanding Balance (${billInfo.billCount} bills)`
                            : 'Outstanding Balance'}
                        </p>
                        <p className="text-xs text-amber-700 mt-0.5">
                          {billInfo.oldestMonth
                            ? `From ${billInfo.oldestMonth} onwards`
                            : billInfo.billStatus === 'Partial' ? 'Partial payment — remaining:' : 'Unpaid bill — amount due:'}
                        </p>
                      </div>
                    </div>
                    <p className="text-lg font-black text-amber-800 flex-shrink-0">GHC {billInfo.balance.toFixed(2)}</p>
                  </div>
                )}
                {selectedCustomer.status !== 'Disconnected' && !billLoading && billInfo && !billInfo.hasBill && (
                  <div className="mt-3 bg-primary/5 border border-primary/15 rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-primary">
                    <CheckCircle size={14} className="flex-shrink-0" /> No outstanding balance — all bills cleared.
                  </div>
                )}
              </div>
            ) : (
              <div ref={searchRef} className="relative">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                    onFocus={() => setShowDropdown(true)}
                    placeholder={customersLoaded ? `Search ${customers.length} registered customers...` : 'Loading customers...'}
                    className="pl-9" />
                </div>
                {showDropdown && filteredCustomers.length > 0 && (
                  <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                    <ul className="max-h-56 overflow-y-auto">
                      {filteredCustomers.map(c => (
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
                              <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${c.status === 'Active' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>{c.status}</span>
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
                  <p className="text-xs text-amber-700 mt-0.5">Only registered customers can make payments.</p>
                  <Button type="button" size="sm" className="mt-3 bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5" onClick={() => navigate('/customers')}>
                    <UserPlus size={13} /> Register Customer
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Payment Details */}
          {selectedCustomer && (
            <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
              <h3 className="font-bold text-foreground text-base">2. Payment Details</h3>

              <div>
                <Label className="text-sm font-medium">
                  Amount (GHC) <span className="text-destructive">*</span>
                  {selectedCustomer?.status === 'Disconnected' && (
                    <span className="ml-2 text-xs text-destructive font-normal">
                      (includes GHC {RECONNECTION_FEE}.00 reconnection fee)
                    </span>
                  )}
                  {selectedCustomer?.status !== 'Disconnected' && billInfo?.hasBill && billInfo.balance && billInfo.balance > 0 && (
                    <span className="ml-2 text-xs text-amber-600 font-normal">
                      {billInfo.billCount && billInfo.billCount > 1
                        ? `(${billInfo.billCount} bills, GHC ${billInfo.balance.toFixed(2)} total)`
                        : `(Balance: GHC ${billInfo.balance.toFixed(2)})`}
                    </span>
                  )}
                </Label>
                <Input type="number" min="0" step="0.01" max={form.paymentType === 'Monthly Water Bill' && billInfo?.hasBill && billInfo.balance && billInfo.balance > 0 ? billInfo.balance : undefined} value={form.amountPaid} onChange={e => set('amountPaid', e.target.value)} placeholder="0.00" className="mt-1 text-lg font-semibold" />
                {form.paymentType === 'Monthly Water Bill' && billInfo?.hasBill && billInfo.balance && billInfo.balance > 0 && parseFloat(form.amountPaid || '0') > billInfo.balance && (
                  <p className="text-xs text-destructive mt-1 font-medium">Amount cannot exceed GHC {billInfo.balance.toFixed(2)}</p>
                )}
              </div>

              <div>
                <Label className="text-sm font-medium">Payment Type <span className="text-destructive">*</span></Label>
                <Select value={form.paymentType} onValueChange={v => set('paymentType', v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Monthly Water Bill">Water Bill</SelectItem>
                    <SelectItem value="Reconnection Payment">Reconnection Payment</SelectItem>
                    <SelectItem value="New Connection Fee">New Connection Fee</SelectItem>
                    <SelectItem value="Reconnection Fee">Reconnection Fee</SelectItem>
                    <SelectItem value="Sanitation Levy">Sanitation Levy</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm font-medium">Payment Method <span className="text-destructive">*</span></Label>
                {form.paymentType === 'Reconnection Payment' ? (
                  <div className="mt-1 flex items-center gap-2 border border-border rounded-lg px-3 py-2.5 bg-muted">
                    <ShieldCheck size={14} className="text-primary flex-shrink-0" />
                    <span className="text-sm font-semibold text-foreground">Cash (OTP Verified)</span>
                    <span className="ml-auto text-xs text-muted-foreground bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Required</span>
                  </div>
                ) : (
                  <Select value={form.paymentMethod} onValueChange={v => set('paymentMethod', v)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Mobile Money">Mobile Money (Paystack)</SelectItem>
                      <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* MoMo info banner */}
              {isMoMo && (
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 space-y-1.5">
                  <p className="text-sm font-semibold text-primary flex items-center gap-1.5">
                    <ExternalLink size={14} /> Paystack Hosted Payment
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Clicking "Pay with Paystack" will open Paystack's secure payment page where the customer can complete payment via Mobile Money, card, or other methods.
                  </p>
                </div>
              )}

              {!isMoMo && (
                <div>
                  <Label className="text-sm font-medium">Payment Date <span className="text-destructive">*</span></Label>
                  <Input type="date" value={form.paymentDate} onChange={e => set('paymentDate', e.target.value)} className="mt-1" />
                </div>
              )}

              <div>
                <Label className="text-sm font-medium">Collected By <span className="text-destructive">*</span></Label>
                <Input value={form.collectedBy} onChange={e => set('collectedBy', e.target.value)} placeholder="Staff name" className="mt-1" />
              </div>

              {!isMoMo && (
                <div>
                  <Label className="text-sm font-medium">Notes (Optional)</Label>
                  <Textarea value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Additional remarks..." className="mt-1 resize-none" rows={3} />
                </div>
              )}
            </div>
          )}

          {/* OTP Verification for Reconnection Payments */}
          {selectedCustomer && form.paymentType === 'Reconnection Payment' && (
            <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
              <h3 className="font-bold text-foreground text-base flex items-center gap-2">
                <ShieldCheck size={18} className="text-primary" /> 3. OTP Verification
              </h3>
              <p className="text-xs text-muted-foreground">
                An OTP code will be sent to the admin phone for verification before this reconnection payment can be confirmed.
              </p>

              {!otpSent ? (
                <Button
                  type="button"
                  onClick={async () => {
                    if (!form.amountPaid || parseFloat(form.amountPaid) <= 0) { toast.error('Enter a valid amount first.'); return; }
                    if (!form.collectedBy.trim()) { toast.error('Enter "Collected By" first.'); return; }
                    setOtpLoading(true);
                    try {
                      const res = await sendDisconnectionOtp({ customerName: selectedCustomer.fullName ?? '', amount: parseFloat(form.amountPaid), action: 'send' });
                      if (res.success) {
                        setOtpSent(true);
                        toast.success('OTP sent to admin phone for verification.');
                      } else {
                        toast.error(res.message);
                      }
                    } catch { toast.error('Failed to send OTP. Please try again.'); }
                    finally { setOtpLoading(false); }
                  }}
                  disabled={otpLoading}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2"
                >
                  {otpLoading ? <><Loader2 size={16} className="animate-spin" /> Sending OTP…</> : <><Send size={16} /> Send OTP to Admin</>}
                </Button>
              ) : !otpVerified ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-xl px-4 py-2.5 text-sm text-primary">
                    <Send size={14} className="flex-shrink-0" />
                    <span>OTP sent! Enter the code received by admin.</span>
                  </div>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="text-center text-2xl font-bold tracking-[0.5em] py-4"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={async () => {
                        setOtpLoading(true);
                        try {
                          const res = await sendDisconnectionOtp({ customerName: selectedCustomer.fullName ?? '', amount: parseFloat(form.amountPaid), action: 'send' });
                          if (res.success) { toast.success('New OTP sent.'); setOtpCode(''); }
                          else toast.error(res.message);
                        } catch { toast.error('Failed to resend.'); }
                        finally { setOtpLoading(false); }
                      }}
                      disabled={otpLoading}
                      className="flex-1"
                    >
                      Resend
                    </Button>
                    <Button
                      type="button"
                      onClick={async () => {
                        if (otpCode.length !== 6) { toast.error('Enter the 6-digit code.'); return; }
                        setOtpLoading(true);
                        try {
                          const res = await sendDisconnectionOtp({ customerName: selectedCustomer.fullName ?? '', amount: parseFloat(form.amountPaid), action: 'verify', otpCode });
                          if (res.success) {
                            setOtpVerified(true);
                            toast.success('OTP verified! You can now confirm payment.');
                          } else {
                            toast.error(res.message);
                          }
                        } catch { toast.error('Verification failed. Please try again.'); }
                        finally { setOtpLoading(false); }
                      }}
                      disabled={otpLoading || otpCode.length !== 6}
                      className="flex-1 bg-primary text-primary-foreground font-bold"
                    >
                      {otpLoading ? <Loader2 size={16} className="animate-spin" /> : 'Verify OTP'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700">
                  <CheckCircle size={16} className="flex-shrink-0" />
                  <span className="font-semibold">OTP Verified — Payment can be confirmed below</span>
                </div>
              )}
            </div>
          )}

          {/* Action buttons */}
          {selectedCustomer && isMoMo && form.paymentType !== 'Reconnection Payment' && (
            <Button type="button" onClick={handlePayWithPaystack} disabled={redirecting}
              className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl text-base flex items-center justify-center gap-2">
              {redirecting
                ? <><Loader2 size={18} className="animate-spin" /> Opening Paystack…</>
                : <><ExternalLink size={18} /> Pay with Paystack</>}
            </Button>
          )}
          {selectedCustomer && form.paymentType === 'Reconnection Payment' && (
            <Button type="submit" disabled={loading || !otpVerified}
              className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl text-base flex items-center justify-center gap-2">
              {loading ? 'Recording…' : !otpVerified ? <><ShieldCheck size={18} /> Verify OTP First</> : 'Confirm Reconnection Payment & Generate Receipt'}
            </Button>
          )}
          {selectedCustomer && !isMoMo && form.paymentType !== 'Reconnection Payment' && (
            <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl text-base">
              {loading ? 'Recording…' : 'Record Payment & Generate Receipt'}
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
