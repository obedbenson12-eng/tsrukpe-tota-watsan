import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitPayment, getCustomers, GetCustomersOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Printer, ClipboardList, Search, UserCheck, X, MapPin, Phone, Zap, MessageSquare, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

type Customer = GetCustomersOutputType['customers'][0];

type SuccessData = {
  id: string; receiptNumber: string; fullName: string;
  amount: string; type: string; date: string; collectedBy: string; method: string;
  location: string; timestamp: string; smsSent: boolean; smsError?: string;
  billUpdated: boolean; billStatus?: string; billBalance?: number;
};

const defaultForm = {
  fullName: '', housePlotNumber: '', phoneNumber: '',
  amountPaid: '', paymentType: 'Monthly Water Bill', paymentMethod: 'Cash',
  paymentDate: new Date().toISOString().split('T')[0], collectedBy: '', notes: '',
};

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

  const selectCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    setForm((f) => ({ ...f, fullName: c.fullName ?? '', housePlotNumber: c.location ?? '', phoneNumber: c.phoneNumber ?? '' }));
    setSearchQuery('');
    setShowDropdown(false);
  };

  const clearCustomer = () => {
    setSelectedCustomer(null);
    setForm((f) => ({ ...f, fullName: '', housePlotNumber: '', phoneNumber: '' }));
  };

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) { toast.error('Please select or enter a customer name.'); return; }
    if (!form.amountPaid || parseFloat(form.amountPaid) <= 0) { toast.error('Enter a valid amount.'); return; }
    if (!form.collectedBy.trim()) { toast.error('Collected By is required.'); return; }
    setLoading(true);
    try {
      const res = await submitPayment({
        fullName: form.fullName,
        housePlotNumber: form.housePlotNumber,
        phoneNumber: form.phoneNumber,
        amountPaid: parseFloat(form.amountPaid),
        paymentType: form.paymentType,
        paymentMethod: form.paymentMethod,
        paymentDate: form.paymentDate,
        collectedBy: form.collectedBy,
        notes: form.notes,
      });
      setSuccess({
        id: res.id, receiptNumber: res.receiptNumber, fullName: form.fullName,
        amount: parseFloat(form.amountPaid).toLocaleString('en-GH', { minimumFractionDigits: 2 }),
        type: form.paymentType, date: form.paymentDate,
        collectedBy: form.collectedBy, method: form.paymentMethod,
        location: form.housePlotNumber,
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

          {/* Bill update banner */}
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

          {/* SMS status banner */}
          {success.smsSent ? (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-4 text-sm text-primary">
              <MessageSquare size={15} className="flex-shrink-0" />
              <span>SMS receipt sent to <strong>{form.phoneNumber}</strong></span>
            </div>
          ) : form.phoneNumber ? (
            <div className="flex flex-col gap-1 bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-2.5 mb-4 text-sm text-destructive">
              <div className="flex items-center gap-2">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span className="font-medium">SMS could not be delivered.</span>
              </div>
              {success.smsError && <p className="text-xs opacity-80 pl-5">{success.smsError}</p>}
            </div>
          ) : null}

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
            <Button variant="outline" className="flex-1" onClick={() => window.print()}>
              <Printer size={15} className="mr-2" /> Print Receipt
            </Button>
            <Button className="flex-1 bg-primary text-primary-foreground font-bold"
              onClick={() => { setSuccess(null); setSelectedCustomer(null); setForm(defaultForm); }}>
              New Payment
            </Button>
          </div>
          <button onClick={() => navigate('/records')} className="mt-4 text-sm text-primary hover:underline flex items-center gap-1 mx-auto">
            <ClipboardList size={14} /> View all payment records
          </button>
        </div>

        {/* Print-only clean receipt */}
        <div className="hidden print:block w-full max-w-sm mx-auto font-sans text-black">
          {/* Header */}
          <div className="text-center border-b-2 border-black pb-3 mb-4">
            <h1 className="text-xl font-bold uppercase tracking-wide">Tsrukpe-Tota WATSAN</h1>
            <p className="text-sm">Water & Sanitation Services</p>
            <p className="text-xs mt-1">Official Payment Receipt</p>
          </div>

          {/* Receipt rows */}
          <table className="w-full text-sm">
            <tbody>
              {[
                { label: 'Receipt No.', value: `#${success.receiptNumber}` },
                { label: 'Customer', value: success.fullName },
                { label: 'Location', value: success.location || '—' },
                { label: 'Amount Paid', value: `GHC ${success.amount}` },
                { label: 'Payment Type', value: success.type },
                { label: 'Payment Method', value: success.method },
                { label: 'Collected By', value: success.collectedBy },
                { label: 'Date & Time', value: formattedDateTime },
              ].map(({ label, value }) => (
                <tr key={label} className="border-b border-gray-300">
                  <td className="py-2 pr-4 text-gray-600 font-medium w-36">{label}</td>
                  <td className="py-2 font-semibold">{value}</td>
                </tr>
              ))}
              {success.billUpdated && success.billBalance !== undefined && success.billBalance > 0 && (
                <tr className="border-b border-gray-300">
                  <td className="py-2 pr-4 text-gray-600 font-medium">Balance Due</td>
                  <td className="py-2 font-bold">GHC {success.billBalance.toFixed(2)}</td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Footer */}
          <div className="mt-6 text-center text-xs text-gray-500 border-t border-gray-300 pt-3">
            <p>Thank you for your payment.</p>
            <p className="mt-1">This is an official receipt from Tsrukpe-Tota WATSAN.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Collect Revenue</h2>
          <p className="text-muted-foreground text-sm mt-1">Search for a registered customer or enter details manually.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Section 1: Customer Search */}
          <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
            <h3 className="font-bold text-foreground text-base">1. Select Customer</h3>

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
                    {filteredCustomers.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-muted-foreground text-center">No customer found — you can fill in details manually below</div>
                    ) : (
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
                    )}
                  </div>
                )}
              </div>
            )}

            {!selectedCustomer && (
              <div className="space-y-3 pt-1 border-t border-border">
                <p className="text-xs text-muted-foreground">Or fill in manually if the customer is not registered:</p>
                <div>
                  <Label className="text-sm font-medium">Full Name <span className="text-destructive">*</span></Label>
                  <Input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Customer full name" className="mt-1" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm font-medium">Location</Label>
                    <Input value={form.housePlotNumber} onChange={(e) => set('housePlotNumber', e.target.value)} placeholder="e.g. Zone A" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Phone Number</Label>
                    <Input value={form.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} placeholder="0XX XXX XXXX" className="mt-1" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Payment Details */}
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

          <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl text-base">
            {loading ? 'Recording...' : 'Record Payment & Generate Receipt'}
          </Button>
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
