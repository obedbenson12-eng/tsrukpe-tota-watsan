import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitPayment } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Printer, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';

type SuccessData = {
  id: string; receiptNumber: string; fullName: string;
  amount: string; type: string; date: string; collectedBy: string; method: string;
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

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) { toast.error('Full name is required.'); return; }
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
      });
    } catch {
      toast.error('Failed to submit payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-muted flex items-center justify-center px-4 py-10">
        <div className="bg-card rounded-2xl shadow-lg p-8 max-w-md w-full text-center border border-border">
          <div className="flex justify-center mb-4">
            <div className="bg-green-100 rounded-full p-4">
              <CheckCircle size={48} className="text-green-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-1">Payment Recorded!</h2>
          <p className="text-muted-foreground mb-6 text-sm">Visible to everyone on this link in real time</p>
          <div className="bg-muted rounded-xl p-5 text-left space-y-3 mb-6 border border-border">
            <Row label="Receipt No." value={`#${success.receiptNumber}`} highlight />
            <Row label="Customer" value={success.fullName} />
            <Row label="Plot / House" value={success.id ? (success.fullName ? form.housePlotNumber || '—' : '—') : '—'} />
            <Row label="Amount" value={`GH₵ ${success.amount}`} green />
            <Row label="Type" value={success.type} />
            <Row label="Method" value={success.method} />
            <Row label="Collected By" value={success.collectedBy} />
            <Row label="Date" value={new Date(success.date + 'T00:00:00').toLocaleDateString()} />
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => window.print()}>
              <Printer size={15} className="mr-2" /> Print Receipt
            </Button>
            <Button className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
              onClick={() => setSuccess(null)}>
              New Payment
            </Button>
          </div>
          <button onClick={() => navigate('/records')} className="mt-4 text-sm text-primary hover:underline flex items-center gap-1 mx-auto">
            <ClipboardList size={14} /> View all payment records
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Collect Revenue</h2>
          <p className="text-muted-foreground text-sm mt-1">Record a new payment from a customer.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Section 1: Customer Info */}
          <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
            <h3 className="font-bold text-foreground text-base">1. Customer Information</h3>
            <div>
              <Label className="text-sm font-medium">Full Name <span className="text-destructive">*</span></Label>
              <Input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Enter customer full name" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium">Location</Label>
                <Input value={form.housePlotNumber} onChange={(e) => set('housePlotNumber', e.target.value)} placeholder="e.g. Near the school, Zone A" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Phone Number</Label>
                <Input value={form.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} placeholder="0XX XXX XXXX" className="mt-1" />
              </div>
            </div>
          </div>

          {/* Section 2: Payment Details */}
          <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
            <h3 className="font-bold text-foreground text-base">2. Payment Details</h3>
            <div>
              <Label className="text-sm font-medium">Amount (GH₵) <span className="text-destructive">*</span></Label>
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

          <Button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-4 rounded-xl text-base">
            {loading ? 'Recording...' : 'Record Payment & Generate Receipt'}
          </Button>
        </form>
      </div>
    </div>
  );
}

function Row({ label, value, highlight, green }: { label: string; value?: string; highlight?: boolean; green?: boolean }) {
  return (
    <div className="flex justify-between items-center text-sm border-b border-border pb-2 last:border-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${highlight ? 'text-primary' : green ? 'text-green-600' : 'text-foreground'}`}>{value || '—'}</span>
    </div>
  );
}
