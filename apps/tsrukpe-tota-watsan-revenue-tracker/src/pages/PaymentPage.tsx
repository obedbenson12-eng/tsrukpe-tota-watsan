import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitPayment, getCustomers, GetCustomersOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Printer, ClipboardList, Search, UserCheck, X, MapPin, Phone, Zap, MessageSquare, AlertCircle, UserPlus, Download } from 'lucide-react';
import { toast } from 'sonner';

type Customer = GetCustomersOutputType['customers'][0];

type SuccessData = {
  id: string; receiptNumber: string; fullName: string;
  amount: string; type: string; date: string; collectedBy: string; method: string;
  location: string; timestamp: string; smsSent: boolean; smsError?: string;
  billUpdated: boolean; billStatus?: string; billBalance?: number;
};

const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

async function logoToBase64(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

const defaultForm = {
  amountPaid: '', paymentType: 'Monthly Water Bill', paymentMethod: 'Cash',
  paymentDate: new Date().toISOString().split('T')[0], collectedBy: '', notes: '',
};

async function printReceipt(s: SuccessData, formattedDateTime: string) {
  const logoSrc = await logoToBase64(LOGO_URL);
  const balanceRow = s.billUpdated && s.billBalance !== undefined && s.billBalance > 0
    ? `<tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:7px 0;color:#666;font-size:12px;width:140px;">Balance Due</td>
        <td style="padding:7px 0;font-weight:700;font-size:12px;color:#c0392b;">GHC ${s.billBalance.toFixed(2)}</td>
       </tr>`
    : '';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Receipt #${s.receiptNumber}</title>
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family: Arial, Helvetica, sans-serif; background:#fff; color:#111; padding:32px 36px; max-width:480px; margin:0 auto; }
    .watermark { color:#1e3a8a; opacity:0.04; font-size:80px; font-weight:900; position:fixed; top:45%; left:50%; transform:translate(-50%,-50%) rotate(-30deg); pointer-events:none; white-space:nowrap; }
    @media print { .no-print { display:none !important; } }
  </style>
</head>
<body>
  <div class="watermark">WATSAN</div>

  <!-- LOGO BANNER -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-bottom:3px solid #1e3a8a;margin-bottom:14px;">
    <tr>
      <td align="center" style="padding-bottom:12px;">
        <img src="${logoSrc}" width="100" height="100" style="display:block;margin:0 auto;object-fit:contain;" alt="WATSAN Logo"/>
        <div style="font-size:18px;font-weight:900;color:#1e3a8a;margin-top:7px;letter-spacing:0.5px;">Tsrukpe-Tota WATSAN</div>
        <div style="font-size:11px;color:#555;margin-top:3px;">Water &amp; Sanitation — Revenue Collection</div>
        <div style="font-size:10px;color:#888;margin-top:2px;">Community Water &amp; Sanitation Agency</div>
      </td>
    </tr>
  </table>

  <!-- RECEIPT TITLE -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px;">
    <tr>
      <td><div style="font-size:16px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1px;">Payment Receipt</div></td>
      <td align="right" style="font-size:10px;color:#888;line-height:1.7;">
        <div>Receipt #${s.receiptNumber}</div>
        <div>${formattedDateTime}</div>
      </td>
    </tr>
  </table>

  <!-- RECEIPT ROWS -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:18px;">
    <tbody>
      ${[
        ['Customer', s.fullName],
        ['Location', s.location || '—'],
        ['Amount Paid', `GHC ${s.amount}`],
        ['Payment Type', s.type],
        ['Payment Method', s.method],
        ['Collected By', s.collectedBy],
        ['Date & Time', formattedDateTime],
      ].map(([label, value]) => `
        <tr style="border-bottom:1px solid #e5e7eb;">
          <td style="padding:7px 0;color:#666;font-size:12px;width:140px;">${label}</td>
          <td style="padding:7px 0;font-weight:600;font-size:12px;">${value}</td>
        </tr>`).join('')}
      ${balanceRow}
    </tbody>
  </table>

  <!-- AMOUNT BOX -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:18px;">
    <tr>
      <td style="background:#1e3a8a;padding:12px 16px;vertical-align:middle;border-radius:6px 0 0 6px;">
        <div style="color:#fff;font-size:12px;opacity:0.85;">Total Amount Paid</div>
      </td>
      <td style="background:#1e3a8a;padding:12px 16px;text-align:right;vertical-align:middle;border-radius:0 6px 6px 0;white-space:nowrap;">
        <span style="color:#fff;font-size:24px;font-weight:900;">GHC ${s.amount}</span>
      </td>
    </tr>
  </table>

  <!-- FOOTER -->
  <div style="border-top:1px solid #e5e7eb;padding-top:10px;text-align:center;font-size:9.5px;color:#aaa;line-height:1.7;">
    <p>Thank you for your payment.</p>
    <p>This is an official receipt from Tsrukpe-Tota Water &amp; Sanitation (WATSAN).</p>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=600,height=800');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  setTimeout(() => win.print(), 800);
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
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getCustomers({}).then((res) => {
      setCustomers(res.customers);
      setCustomersLoaded(true);
    });
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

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
    setSearchQuery('');
    setShowDropdown(false);
  };

  const clearCustomer = () => {
    setSelectedCustomer(null);
    setPhoneNumber('');
  };

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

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
        phoneNumber: phoneNumber,
        amountPaid: parseFloat(form.amountPaid),
        paymentType: form.paymentType,
        paymentMethod: form.paymentMethod,
        paymentDate: form.paymentDate,
        collectedBy: form.collectedBy,
        notes: form.notes,
      });
      setSuccess({
        id: res.id,
        receiptNumber: res.receiptNumber,
        fullName: selectedCustomer.fullName ?? '',
        amount: parseFloat(form.amountPaid).toLocaleString('en-GH', { minimumFractionDigits: 2 }),
        type: form.paymentType,
        date: form.paymentDate,
        collectedBy: form.collectedBy,
        method: form.paymentMethod,
        location: selectedCustomer.location ?? '',
        timestamp: res.timestamp,
        smsSent: res.smsSent,
        smsError: res.smsError,
        billUpdated: res.billUpdated,
        billStatus: res.billStatus,
        billBalance: res.billBalance,
      });
    } catch {
      toast.error('Failed to submit payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    const formattedDateTime = new Date(success.timestamp).toLocaleString('en-GH', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });

    return (
      <div className="min-h-screen bg-muted flex items-center justify-center px-4 py-10">
        {/* Screen view */}
        <div className="bg-card rounded-2xl shadow-lg p-8 max-w-md w-full text-center border border-border print:hidden">
          <div className="flex justify-center mb-4">
            <div className="bg-primary/10 rounded-full p-4">
              <CheckCircle size={48} className="text-primary" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-1">Payment Recorded!</h2>
          <p className="text-muted-foreground mb-4 text-sm">Visible to everyone on this link in real time</p>

          {success.billUpdated && success.billStatus === 'Paid' && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-3 text-sm text-primary">
              <CheckCircle size={15} className="flex-shrink-0" />
              <span>Bill marked as <strong>Fully Paid</strong> in the billing system.</span>
            </div>
          )}
          {success.billUpdated && success.billStatus === 'Partial' && success.billBalance !== undefined && (
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 mb-3 text-sm text-amber-700">
              <AlertCircle size={15} className="flex-shrink-0" />
              <span>Partial payment recorded. Outstanding balance: <strong>GHC {success.billBalance.toFixed(2)}</strong></span>
            </div>
          )}

          {success.smsSent && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-4 text-sm text-primary">
              <MessageSquare size={15} className="flex-shrink-0" />
              <span>SMS receipt sent to <strong>{phoneNumber}</strong></span>
            </div>
          )}

          <div className="bg-muted rounded-xl p-5 text-left space-y-3 mb-6 border border-border">
            <Row label="Receipt No." value={`#${success.receiptNumber}`} highlight />
            <Row label="Customer" value={success.fullName} />
            <Row label="Location" value={success.location || '—'} />
            <Row label="Amount" value={`GHC ${success.amount}`} highlight />
            <Row label="Type" value={success.type} />
            <Row label="Method" value={success.method} />
            <Row label="Collected By" value={success.collectedBy} />
            <Row label="Date & Time" value={formattedDateTime} />
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => printReceipt(success, formattedDateTime)}>
              <Printer size={15} className="mr-2" /> Print
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => printReceipt(success, formattedDateTime)}>
              <Download size={15} className="mr-2" /> Download PDF
            </Button>
            <Button className="flex-1 bg-primary text-primary-foreground font-bold"
              onClick={() => { setSuccess(null); setSelectedCustomer(null); setForm(defaultForm); setPhoneNumber(''); }}>
              New Payment
            </Button>
          </div>
          <button onClick={() => navigate('/records')} className="mt-4 text-sm text-primary hover:underline flex items-center gap-1 mx-auto">
            <ClipboardList size={14} /> View all payment records
          </button>
        </div>

        {/* print-only section removed — handled via printReceipt() */}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Collect Revenue</h2>
          <p className="text-muted-foreground text-sm mt-1">Only registered customers can make payments.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Section 1: Customer Search */}
          <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
            <h3 className="font-bold text-foreground text-base">1. Select Registered Customer</h3>

            {selectedCustomer ? (
              <div className="flex items-start justify-between gap-3 bg-primary/5 border border-primary/20 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="bg-primary/10 rounded-full p-2 mt-0.5">
                    <UserCheck size={18} className="text-primary" />
                  </div>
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
            ) : (
              <div ref={searchRef} className="relative">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                    onFocus={() => setShowDropdown(true)}
                    placeholder={customersLoaded ? `Search ${customers.length} registered customer${customers.length !== 1 ? 's' : ''}...` : 'Loading customers...'}
                    className="pl-9"
                  />
                </div>
                {showDropdown && searchQuery.trim().length > 0 && (
                  <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                    {filteredCustomers.length > 0 ? (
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
                    ) : null}
                  </div>
                )}
              </div>
            )}

            {/* Not found — prompt to register */}
            {noResultsFound && !selectedCustomer && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                <AlertCircle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-amber-800">Customer not found in the system</p>
                  <p className="text-xs text-amber-700 mt-0.5">
                    Only registered customers can make payments. Please register this customer first.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3 bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5"
                    onClick={() => navigate('/customers')}
                  >
                    <UserPlus size={13} /> Register Customer
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Payment Details — only shown when customer is selected */}
          {selectedCustomer && (
            <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
              <h3 className="font-bold text-foreground text-base">2. Payment Details</h3>
              <div>
                <Label className="text-sm font-medium">Amount (GHC) <span className="text-destructive">*</span></Label>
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
                <Select value={form.paymentMethod} onValueChange={(v) => set('paymentMethod', v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                    <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Payment Date <span className="text-destructive">*</span></Label>
                <Input type="date" value={form.paymentDate} onChange={(e) => set('paymentDate', e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Collected By <span className="text-destructive">*</span></Label>
                <Input value={form.collectedBy} onChange={(e) => set('collectedBy', e.target.value)} placeholder="Staff name" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Notes (Optional)</Label>
                <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Additional remarks..." className="mt-1 resize-none" rows={3} />
              </div>
            </div>
          )}

          {selectedCustomer && (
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
