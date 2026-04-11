import { useState } from 'react';
import { saveCustomer, GetCustomersOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

type Customer = GetCustomersOutputType['customers'][0];

interface Props {
  customer?: Customer;
  onSaved: (customer: Customer) => void;
  onCancel: () => void;
}

const blank = {
  fullName: '', location: '', phoneNumber: '', email: '',
  connectionType: 'Domestic', status: 'Active',
  meterNumber: '', dateRegistered: new Date().toISOString().split('T')[0], notes: '',
};

export default function CustomerForm({ customer, onSaved, onCancel }: Props) {
  const [form, setForm] = useState(customer ? {
    fullName: customer.fullName ?? '',
    location: customer.location ?? '',
    phoneNumber: customer.phoneNumber ?? '',
    email: customer.email ?? '',
    connectionType: customer.connectionType ?? 'Domestic',
    status: customer.status ?? 'Active',
    meterNumber: customer.meterNumber ?? '',
    dateRegistered: customer.dateRegistered ?? new Date().toISOString().split('T')[0],
    notes: customer.notes ?? '',
  } : blank);
  const [loading, setLoading] = useState(false);

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) { toast.error('Full name is required.'); return; }
    setLoading(true);
    try {
      const res = await saveCustomer({ ...form, id: customer?.id });
      onSaved({ ...form, id: res.id });
      toast.success(customer ? 'Customer updated!' : 'Customer added successfully!');
    } catch {
      toast.error('Failed to save customer.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Label className="text-sm font-medium">Full Name <span className="text-destructive">*</span></Label>
          <Input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="e.g. Kwame Asante" className="mt-1" />
        </div>
        <div>
          <Label className="text-sm font-medium">Phone Number</Label>
          <Input value={form.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} placeholder="0XX XXX XXXX" className="mt-1" />
        </div>
        <div>
          <Label className="text-sm font-medium">Email</Label>
          <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="email@example.com" className="mt-1" />
        </div>
        <div className="col-span-2">
          <Label className="text-sm font-medium">Location</Label>
          <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Near the school, Zone A" className="mt-1" />
        </div>
        <div>
          <Label className="text-sm font-medium">Meter Number</Label>
          <Input value={form.meterNumber} onChange={(e) => set('meterNumber', e.target.value)} placeholder="e.g. MT-001" className="mt-1" />
        </div>
        <div>
          <Label className="text-sm font-medium">Date Registered</Label>
          <Input type="date" value={form.dateRegistered} onChange={(e) => set('dateRegistered', e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label className="text-sm font-medium">Connection Type</Label>
          <Select value={form.connectionType} onValueChange={(v) => set('connectionType', v)}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Domestic">Domestic</SelectItem>
              <SelectItem value="Commercial">Commercial</SelectItem>
              <SelectItem value="Institutional">Institutional</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-sm font-medium">Status</Label>
          <Select value={form.status} onValueChange={(v) => set('status', v)}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="Inactive">Inactive</SelectItem>
              <SelectItem value="Disconnected">Disconnected</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2">
          <Label className="text-sm font-medium">Notes</Label>
          <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Additional notes..." className="mt-1 resize-none" rows={2} />
        </div>
      </div>
      <div className="flex gap-3 pt-1">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button type="submit" disabled={loading} className="flex-1 bg-primary text-primary-foreground font-bold">
          {loading ? 'Saving...' : customer ? 'Update Customer' : 'Add Customer'}
        </Button>
      </div>
    </form>
  );
}
