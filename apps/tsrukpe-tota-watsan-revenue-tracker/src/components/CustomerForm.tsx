import { useState } from 'react';
import { saveCustomer, GetCustomersOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Zap, CreditCard, CheckCircle, XCircle } from 'lucide-react';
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

// Ghana Card format: GHA-XXXXXXXXX-X (GHA + 9 digits + 1 check digit)
const GHANA_ID_REGEX = /^GHA-\d{9}-\d$/;

function validateGhanaId(value: string): { valid: boolean; message: string } {
  if (!value.trim()) return { valid: true, message: '' }; // optional field
  const upper = value.toUpperCase().trim();
  if (!upper.startsWith('GHA-')) return { valid: false, message: 'Must start with GHA-' };
  if (!GHANA_ID_REGEX.test(upper)) return { valid: false, message: 'Format: GHA-XXXXXXXXX-X (9 digits + check digit)' };
  return { valid: true, message: '' };
}

function formatGhanaIdInput(raw: string): string {
  // Auto-format as user types: GHA-123456789-0
  const digits = raw.replace(/[^0-9]/g, '');
  if (!raw.startsWith('GHA') && !raw.startsWith('gha')) {
    // Let user type freely if they haven't started with GHA
    return raw.toUpperCase();
  }
  // Already starts with GHA, guide formatting
  const upper = raw.toUpperCase();
  return upper;
}

export default function CustomerForm({ customer, onSaved, onCancel }: Props) {
  const isNew = !customer;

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
  const [assignedMeter, setAssignedMeter] = useState<string | null>(null);
  const [ghanaIdTouched, setGhanaIdTouched] = useState(false);

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const ghanaIdValidation = validateGhanaId(form.email);
  const showGhanaIdError = ghanaIdTouched && !ghanaIdValidation.valid;

  const handleGhanaIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatGhanaIdInput(e.target.value);
    set('email', formatted);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) { toast.error('Full name is required.'); return; }

    // Validate Ghana ID if provided
    if (form.email.trim()) {
      setGhanaIdTouched(true);
      const check = validateGhanaId(form.email);
      if (!check.valid) {
        toast.error(`Invalid Ghana ID: ${check.message}`);
        return;
      }
    }

    setLoading(true);
    try {
      const res = await saveCustomer({ ...form, id: customer?.id });
      const finalMeter = res.meterNumber ?? form.meterNumber;
      if (isNew && res.meterNumber) {
        setAssignedMeter(res.meterNumber);
      }
      onSaved({ ...form, meterNumber: finalMeter, id: res.id });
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
          <Label className="text-sm font-medium flex items-center gap-1">
            <CreditCard size={13} className="text-primary" /> Ghana ID
          </Label>
          <div className="relative mt-1">
            <Input
              value={form.email}
              onChange={handleGhanaIdChange}
              onBlur={() => form.email.trim() && setGhanaIdTouched(true)}
              placeholder="GHA-XXXXXXXXX-X"
              className={`pr-8 font-mono ${showGhanaIdError ? 'border-destructive focus-visible:ring-destructive' : form.email.trim() && ghanaIdValidation.valid ? 'border-green-500 focus-visible:ring-green-500' : ''}`}
              maxLength={15}
            />
            {form.email.trim() && (
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                {ghanaIdValidation.valid
                  ? <CheckCircle size={15} className="text-green-500" />
                  : <XCircle size={15} className="text-destructive" />
                }
              </div>
            )}
          </div>
          {showGhanaIdError && (
            <p className="text-xs text-destructive mt-1 flex items-center gap-1">
              <XCircle size={11} /> {ghanaIdValidation.message}
            </p>
          )}
          {!showGhanaIdError && (
            <p className="text-xs text-muted-foreground mt-1">Format: GHA-123456789-0 (optional)</p>
          )}
        </div>

        <div className="col-span-2">
          <Label className="text-sm font-medium">Location</Label>
          <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Near the school, Zone A" className="mt-1" />
        </div>

        {/* Meter Number */}
        <div className="col-span-2">
          <Label className="text-sm font-medium flex items-center gap-1">
            <Zap size={13} className="text-primary" /> Meter Number
          </Label>
          {isNew ? (
            <div className="mt-1">
              {assignedMeter ? (
                <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-lg px-3 py-2">
                  <Zap size={14} className="text-primary" />
                  <span className="font-mono font-bold text-primary">{assignedMeter}</span>
                  <span className="text-xs text-muted-foreground ml-1">(Auto-assigned)</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <Input
                    value={form.meterNumber}
                    onChange={(e) => set('meterNumber', e.target.value)}
                    placeholder="Leave blank to auto-generate (e.g. MT-2026-4821)"
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground">Leave blank to auto-generate a meter ID</p>
                </div>
              )}
            </div>
          ) : (
            <Input value={form.meterNumber} onChange={(e) => set('meterNumber', e.target.value)} placeholder="e.g. MT-001" className="mt-1" />
          )}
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
