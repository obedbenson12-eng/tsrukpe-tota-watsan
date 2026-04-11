import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitPayment } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Printer } from 'lucide-react';
import { toast } from 'sonner';

type SuccessData = { id: string; receiptNumber: string; fullName: string; amount: string; type: string; date: string };

export default function PaymentPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<SuccessData | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    housePlotNumber: '',
    phoneNumber: '',
    amountPaid: '',
    paymentType: '',
    paymentMethod: '',
    paymentDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName || !form.amountPaid || !form.paymentType || !form.paymentMethod) {
      toast.error('Please fill in all required fields.');
      return;
    }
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
        notes: form.notes,
      });
      setSuccess({
        id: res.id,
        receiptNumber: res.receiptNumber,
        fullName: form.fullName,
        amount: parseFloat(form.amountPaid).toLocaleString('en-GH', { minimumFractionDigits: 2 }),
        type: form.paymentType,
        date: form.paymentDate,
      });
      toast.success('Payment recorded successfully!');
    } catch {
      toast.error('Failed to submit payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-10">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <div className="flex justify-center mb-4">
            <div className="bg-green-100 rounded-full p-4">
              <CheckCircle size={48} className="text-green-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-1">Payment Confirmed!</h2>
          <p className="text-gray-500 mb-6 text-sm">This payment is now visible to everyone on this link</p>

          <div className="bg-gray-50 rounded-xl p-5 text-left space-y-3 mb-6 border border-gray-200">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Receipt No.</span>
              <span className="font-bold text-[#003580]">{success.receiptNumber}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Name</span>
              <span className="font-medium">{success.fullName}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Amount</span>
              <span className="font-bold text-green-600">₵{success.amount}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Type</span>
              <span className="font-medium">{success.type}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Date</span>
              <span className="font-medium">{new Date(success.date).toLocaleDateString()}</span>
            </div>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => window.print()}>
              <Printer size={16} className="mr-2" /> Print Receipt
            </Button>
            <Button
              className="flex-1 bg-[#003580] hover:bg-blue-800"
              onClick={() => { setSuccess(null); setForm({ fullName: '', housePlotNumber: '', phoneNumber: '', amountPaid: '', paymentType: '', paymentMethod: '', paymentDate: new Date().toISOString().split('T')[0], notes: '' }); }}
            >
              New Payment
            </Button>
          </div>
          <button onClick={() => navigate('/records')} className="mt-4 text-sm text-[#003580] hover:underline">
            View all payment records →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-xl mx-auto">
        <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-[#003580] px-6 py-5 text-white">
            <h2 className="text-xl font-bold">Submit Payment</h2>
            <p className="text-blue-200 text-sm mt-1">Tsrukpe-Tota Water & Sanitation — WATSAN</p>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div>
              <Label className="text-sm font-medium">Full Name <span className="text-red-500">*</span></Label>
              <Input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Enter your full name" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium">House / Plot No.</Label>
                <Input value={form.housePlotNumber} onChange={(e) => set('housePlotNumber', e.target.value)} placeholder="e.g. Plot 12" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Phone Number</Label>
                <Input value={form.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} placeholder="0XX XXX XXXX" className="mt-1" />
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium">Amount Paid (₵) <span className="text-red-500">*</span></Label>
              <Input type="number" min="0" step="0.01" value={form.amountPaid} onChange={(e) => set('amountPaid', e.target.value)} placeholder="0.00" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium">Payment Type <span className="text-red-500">*</span></Label>
                <Select value={form.paymentType} onValueChange={(v) => set('paymentType', v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Monthly Water Bill">Monthly Water Bill</SelectItem>
                    <SelectItem value="New Connection Fee">New Connection Fee</SelectItem>
                    <SelectItem value="Reconnection Fee">Reconnection Fee</SelectItem>
                    <SelectItem value="Sanitation Levy">Sanitation Levy</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Payment Method <span className="text-red-500">*</span></Label>
                <Select value={form.paymentMethod} onValueChange={(v) => set('paymentMethod', v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select method" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                    <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium">Payment Date <span className="text-red-500">*</span></Label>
              <Input type="date" value={form.paymentDate} onChange={(e) => set('paymentDate', e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-sm font-medium">Notes (optional)</Label>
              <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Any additional information..." className="mt-1 resize-none" rows={3} />
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-[#003580] hover:bg-blue-800 text-white font-bold py-3">
              {loading ? 'Submitting...' : 'Submit Payment'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
