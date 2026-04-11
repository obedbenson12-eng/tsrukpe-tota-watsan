import { useState } from 'react';
import { saveCustomer, GetCustomersOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Zap, CreditCard, CheckCircle, XCircle, ShieldCheck, ShieldX, ShieldAlert } from 'lucide-react';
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

// Ghana Card format: GHA-XXXXXXXXX-X (GHA + 9 digits + dash + 1 check digit)
const GHANA_ID_REGEX = /^GHA-\d{9}-\d$/;

/**
 * Luhn Algorithm — the mathematical check digit system embedded
 * in every Ghana NIA card number to detect invalid/fake IDs.
 * 
 * How it works:
 * 1. Take all 10 digits (9 personal + 1 check digit)
 * 2. Starting from the rightmost digit, double every 2nd digit going left
 * 3. If doubling > 9, subtract 9
 * 4. Sum all digits → must be divisible by 10 to be valid
 */
function luhnValidate(digits: string): boolean {
  let sum = 0;
  let isEven = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits[i], 10);
    if (isEven) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    isEven = !isEven;
  }
  return sum % 10 === 0;
}

type GhanaIdStatus = 'empty' | 'invalid_format' | 'invalid_luhn' | 'valid';

function validateGhanaId(value: string): { status: GhanaIdStatus; message: string } {
  if (!value.trim()) return { status: 'empty', message: '' };

  const upper = value.toUpperCase().trim();

  if (!upper.startsWith('GHA-')) {
    return { status: 'invalid_format', message: 'Ghana Card must start with GHA-' };
  }
  if (!GHANA_ID_REGEX.test(upper)) {
    return { status: 'invalid_format', message: 'Format: GHA-XXXXXXXXX-X  (9 digits + 1 check digit)' };
  }

  // Extract the 10 digits (9 personal + 1 check digit) for Luhn check
  const parts = upper.split('-'); // ['GHA', '123456789', '0']
  const allDigits = parts[1] + parts[2]; // e.g. '1234567890'

  if (!luhnValidate(allDigits)) {
    return {
      status: 'invalid_luhn',
      message: 'Check digit is invalid — this Ghana Card number is not authentic',
    };
  }

  return { status: 'valid', message: 'Ghana Card verified ✓' };
}

/**
 * Smart auto-formatter — guides user to the correct GHA-XXXXXXXXX-X format
 * Strips non-digits/letters and inserts dashes automatically as they type.
 */
function formatGhanaIdInput(raw: string): string {
  const upper = raw.toUpperCase();
  const stripped = upper.replace(/[^A-Z0-9]/g, '');

  if (!stripped.startsWith('GHA')) {
    // Only allow G, GH, GHA prefix while typing
    const prefix = 'GHA'.slice(0, Math.min(stripped.length, 3));
    return prefix;
  }

  const digits = stripped.slice(3).replace(/\D/g, '');

  if (digits.length === 0) return 'GHA-';
  if (digits.length <= 9) return `GHA-${digits}`;
  return `GHA-${digits.slice(0, 9)}-${digits.slice(9, 10)}`;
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

  const validation = validateGhanaId(form.email);
  const showError = ghanaIdTouched && validation.status !== 'empty' && validation.status !== 'valid';

  const handleGhanaIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    set('email', formatGhanaIdInput(e.target.value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) { toast.error('Full name is required.'); return; }

    if (form.email.trim()) {
      setGhanaIdTouched(true);
      if (validation.status === 'invalid_format') {
        toast.error('Invalid Ghana ID format. Must be GHA-XXXXXXXXX-X');
        return;
      }
      if (validation.status === 'invalid_luhn') {
        toast.error('Ghana Card check digit failed — this ID is not a valid NIA-issued number.');
        return;
      }
    }

    setLoading(true);
    try {
      const res = await saveCustomer({ ...form, id: customer?.id });
      const finalMeter = res.meterNumber ?? form.meterNumber;
      if (isNew && res.meterNumber) setAssignedMeter(res.meterNumber);
      onSaved({ ...form, meterNumber: finalMeter, id: res.id });
      toast.success(customer ? 'Customer updated!' : 'Customer added successfully!');
    } catch {
      toast.error('Failed to save customer.');
    } finally {
      setLoading(false);
    }
  };

  // Status indicator UI
  const GhanaIdBadge = () => {
    if (!form.email.trim()) return null;
    if (validation.status === 'valid') {
      return (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-green-600 font-medium">
          <ShieldCheck size={13} /> Ghana Card number verified by Luhn check — authentic format
        </div>
      );
    }
    if (validation.status === 'invalid_luhn') {
      return (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive font-medium">
          <ShieldX size={13} /> {validation.message}
        </div>
      );
    }
    if (showError) {
      return (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive">
          <XCircle size={11} /> {validation.message}
        </div>
      );
    }
    return (
      <p className="text-xs text-muted-foreground mt-1">Format: GHA-123456789-0 (optional)</p>
    );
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

        {/* Ghana ID Field */}
        <div>
          <Label className="text-sm font-medium flex items-center gap-1">
            <CreditCard size={13} className="text-primary" /> Ghana Card ID
          </Label>
          <div className="relative mt-1">
            <Input
              value={form.email}
              onChange={handleGhanaIdChange}
              onBlur={() => form.email.trim() && setGhanaIdTouched(true)}
              placeholder="GHA-XXXXXXXXX-X"
              maxLength={15}
              className={`pr-8 font-mono tracking-widest text-sm ${
                form.email.trim()
                  ? validation.status === 'valid'
                    ? 'border-green-500 focus-visible:ring-green-400'
                    : 'border-destructive focus-visible:ring-destructive'
                  : ''
              }`}
            />
            {form.email.trim() && (
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                {validation.status === 'valid'
                  ? <ShieldCheck size={15} className="text-green-500" />
                  : validation.status === 'invalid_luhn'
                  ? <ShieldX size={15} className="text-destructive" />
                  : <ShieldAlert size={15} className="text-amber-500" />
                }
              </div>
            )}
          </div>
          <GhanaIdBadge />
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
