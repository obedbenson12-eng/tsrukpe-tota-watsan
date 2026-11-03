import { useState, useCallback, useEffect } from 'react';
import { saveCustomer, checkGpsAddress, getCustomerBill, GetCustomersOutputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Zap, CreditCard, XCircle, ShieldCheck, ShieldAlert, MapPin, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';
import RegistrationCodeStep from './RegistrationCodeStep';

type Customer = GetCustomersOutputType['customers'][0];

interface Props {
  customer?: Customer;
  onSaved: (customer: Customer) => void;
  onCancel: () => void;
  /** When true, new customers are NOT saved to backend — form data is passed back for the parent to save after fee payment */
  deferSave?: boolean;
}

const blank = {
  fullName: '', location: '', phoneNumber: '', email: '',
  connectionType: 'Domestic', status: 'Active',
  meterNumber: '', dateRegistered: new Date().toISOString().split('T')[0], notes: '',
  postalAddress: '', houseNumber: '', areaCode: '',
};

// Ghana Card format: GHA-XXXXXXXXX-X
const GHANA_ID_REGEX = /^GHA-\d{9}-\d$/;
type GhanaIdStatus = 'empty' | 'invalid_format' | 'valid';

function validateGhanaId(value: string): { status: GhanaIdStatus; message: string } {
  if (!value.trim()) return { status: 'empty', message: '' };
  const upper = value.toUpperCase().trim();
  if (!upper.startsWith('GHA-')) return { status: 'invalid_format', message: 'Ghana Card must start with GHA-' };
  if (!GHANA_ID_REGEX.test(upper)) return { status: 'invalid_format', message: 'Format: GHA-XXXXXXXXX-X  (9 digits + 1 check digit)' };
  return { status: 'valid', message: 'Ghana Card verified ✓' };
}

function formatGhanaIdInput(raw: string): string {
  const upper = raw.toUpperCase();
  const stripped = upper.replace(/[^A-Z0-9]/g, '');
  if (!stripped.startsWith('GHA')) {
    return 'GHA'.slice(0, Math.min(stripped.length, 3));
  }
  const digits = stripped.slice(3).replace(/\D/g, '');
  if (digits.length === 0) return 'GHA-';
  if (digits.length <= 9) return `GHA-${digits}`;
  return `GHA-${digits.slice(0, 9)}-${digits.slice(9, 10)}`;
}

// Ghana Post GPS format: XX-XXXX-XXXX (2 letters + 3-5 digits + 3-5 digits)
// e.g. GS-0294-3453, ND-002-3421, VL-1234-5678
const GPS_REGEX = /^[A-Z]{2}-\d{3,5}-\d{3,5}$/;
type GpsStatus = 'empty' | 'invalid_format' | 'valid' | 'checking' | 'duplicate' | 'unique';

function validateGpsFormat(value: string): boolean {
  if (!value.trim()) return false;
  return GPS_REGEX.test(value.trim().toUpperCase());
}

function formatGpsInput(raw: string): string {
  const upper = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const parts = upper.split('-');

  // Build step by step
  const letters = upper.replace(/[^A-Z]/g, '').slice(0, 2);
  const digits = upper.replace(/[^0-9]/g, '');

  if (!letters) return upper.slice(0, 2);

  // If user typed the dash manually, respect it
  if (upper.includes('-')) {
    const segs = upper.split('-');
    if (segs.length === 1) return `${segs[0].slice(0, 2)}`;
    if (segs.length === 2) {
      return `${segs[0].slice(0, 2)}-${segs[1].slice(0, 5)}`;
    }
    return `${segs[0].slice(0, 2)}-${segs[1].slice(0, 5)}-${segs[2].slice(0, 5)}`;
  }

  // Auto-insert dashes
  const cleanLetters = letters.slice(0, 2);
  if (digits.length === 0) return cleanLetters;
  if (digits.length <= 5) return `${cleanLetters}-${digits}`;
  return `${cleanLetters}-${digits.slice(0, 5)}-${digits.slice(5, 10)}`;
}

export default function CustomerForm({ customer, onSaved, onCancel, deferSave }: Props) {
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
    postalAddress: customer.postalAddress ?? '',
    houseNumber: customer.houseNumber ?? '',
    areaCode: (customer as any).areaCode ?? '',
  } : { ...blank });

  const [loading, setLoading] = useState(false);
  const [assignedMeter, setAssignedMeter] = useState<string | null>(null);
  const [ghanaIdTouched, setGhanaIdTouched] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('empty');
  const [gpsDuplicateName, setGpsDuplicateName] = useState<string>('');
  const [systemDisconnected, setSystemDisconnected] = useState(false);
  const [codeStep, setCodeStep] = useState(false);

  // Check if customer was system-disconnected (has outstanding debt)
  useEffect(() => {
    if (customer && customer.status === 'Disconnected' && customer.fullName) {
      getCustomerBill({ customerName: customer.fullName }).then(res => {
        if (res.hasBill && res.balance && res.balance > 0) {
          setSystemDisconnected(true);
        }
      }).catch(() => {});
    }
  }, [customer]);
  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const validation = validateGhanaId(form.email);
  const showError = ghanaIdTouched && validation.status !== 'empty' && validation.status !== 'valid';

  const handleGhanaIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    set('email', formatGhanaIdInput(e.target.value));
  };

  // Debounced GPS address duplicate check
  const debouncedGpsCheck = useDebouncedCallback(async (value: string, excludeId?: string) => {
    if (!value.trim() || !validateGpsFormat(value)) {
      setGpsStatus(value.trim() ? 'invalid_format' : 'empty');
      return;
    }
    setGpsStatus('checking');
    try {
      const res = await checkGpsAddress({ gpsAddress: value.trim().toUpperCase(), excludeId });
      if (res.exists) {
        setGpsStatus('duplicate');
        setGpsDuplicateName(res.existingCustomer ?? 'another customer');
      } else {
        setGpsStatus('unique');
      }
    } catch {
      setGpsStatus('valid');
    }
  }, 600);

  const handleGpsChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatGpsInput(e.target.value);
    set('houseNumber', formatted);
    if (!formatted.trim()) {
      setGpsStatus('empty');
      return;
    }
    if (!validateGpsFormat(formatted)) {
      setGpsStatus('invalid_format');
    }
    debouncedGpsCheck(formatted, customer?.id);
  }, [customer?.id, debouncedGpsCheck]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) { toast.error('Full name is required.'); return; }

    // Prevent changing system-disconnected status via form
    if (systemDisconnected && form.status !== 'Disconnected') {
      toast.error('Cannot reactivate — customer must pay outstanding debt first.');
      return;
    }

    if (form.email.trim()) {
      setGhanaIdTouched(true);
      if (validation.status === 'invalid_format') {
        toast.error('Invalid Ghana ID format. Must be GHA-XXXXXXXXX-X');
        return;
      }
    }

    if (form.houseNumber.trim() && !validateGpsFormat(form.houseNumber)) {
      toast.error('Invalid GPS Address format. Use format: XX-XXXX-XXXX (e.g. GS-0294-3453)');
      return;
    }

    if (gpsStatus === 'duplicate') {
      toast.error(`GPS Address already registered to ${gpsDuplicateName}. Please verify.`);
      return;
    }

    if (isNew && form.phoneNumber.replace(/\D/g, '').length >= 9) {
      setCodeStep(true);
      return;
    }

    await doSave();
  };

  const doSave = async () => {
    setLoading(true);
    try {
      if (isNew && deferSave) {
        // Don't save yet — pass form data back to parent for fee payment first
        onSaved({ ...form, meterNumber: form.meterNumber, id: '', creditBalance: 0 } as any);
        toast.success('Customer details captured. Please complete the registration fee.');
        return;
      }
      const res = await saveCustomer({ ...form, id: customer?.id, areaCode: form.areaCode });
      const finalMeter = res.meterNumber ?? form.meterNumber;
      if (isNew && res.meterNumber) setAssignedMeter(res.meterNumber);
      onSaved({ ...form, meterNumber: finalMeter, id: res.id, creditBalance: customer?.creditBalance ?? 0 } as any);
      toast.success(customer ? 'Customer updated!' : 'Customer added successfully!');
    } catch {
      toast.error('Failed to save customer.');
    } finally {
      setLoading(false);
    }
  };

  // Ghana ID badge
  const GhanaIdBadge = () => {
    if (!form.email.trim()) return null;
    if (validation.status === 'valid') {
      return (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-green-600 font-medium">
          <ShieldCheck size={13} /> Valid Ghana Card format ✓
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
    return <p className="text-xs text-muted-foreground mt-1">Format: GHA-123456789-0 (optional)</p>;
  };

  // GPS status badge
  const GpsBadge = () => {
    if (gpsStatus === 'empty') return <p className="text-xs text-muted-foreground mt-1">Format: XX-XXXX-XXXX · e.g. GS-0294-3453 (optional)</p>;
    if (gpsStatus === 'invalid_format') return (
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive">
        <XCircle size={11} /> Invalid format — use XX-XXXX-XXXX (e.g. GS-0294-3453)
      </div>
    );
    if (gpsStatus === 'checking') return (
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 size={11} className="animate-spin" /> Checking database...
      </div>
    );
    if (gpsStatus === 'duplicate') return (
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-600 font-medium">
        <AlertTriangle size={12} /> Already registered to <strong>{gpsDuplicateName}</strong>
      </div>
    );
    if (gpsStatus === 'unique') return (
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-green-600 font-medium">
        <CheckCircle2 size={12} /> GPS address is available ✓
      </div>
    );
    return null;
  };

  const gpsInputClass = () => {
    if (!form.houseNumber.trim()) return '';
    if (gpsStatus === 'duplicate') return 'border-amber-400 focus-visible:ring-amber-400';
    if (gpsStatus === 'unique') return 'border-green-500 focus-visible:ring-green-400';
    if (gpsStatus === 'invalid_format') return 'border-destructive focus-visible:ring-destructive';
    return '';
  };

  const gpsIconRight = () => {
    if (!form.houseNumber.trim()) return null;
    if (gpsStatus === 'checking') return <Loader2 size={14} className="animate-spin text-muted-foreground" />;
    if (gpsStatus === 'duplicate') return <AlertTriangle size={14} className="text-amber-500" />;
    if (gpsStatus === 'unique') return <CheckCircle2 size={14} className="text-green-500" />;
    if (gpsStatus === 'invalid_format') return <XCircle size={14} className="text-destructive" />;
    return null;
  };

  if (codeStep) {
    return (
      <RegistrationCodeStep
        phoneNumber={form.phoneNumber}
        customerName={form.fullName.trim()}
        onBack={() => setCodeStep(false)}
        onVerified={() => { setCodeStep(false); doSave(); }}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">

        {/* Full Name */}
        <div className="col-span-2">
          <Label className="text-sm font-medium">Full Name <span className="text-destructive">*</span></Label>
          <Input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="e.g. Kwame Asante" className="mt-1" />
        </div>

        {/* Phone Number */}
        <div>
          <Label className="text-sm font-medium">Phone Number</Label>
          <Input value={form.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} placeholder="0XX XXX XXXX" className="mt-1" />
        </div>

        {/* Ghana Card ID */}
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
                  : <ShieldAlert size={15} className="text-amber-500" />
                }
              </div>
            )}
          </div>
          <GhanaIdBadge />
        </div>

        {/* Town */}
        <div className="col-span-2">
          <Label className="text-sm font-medium">Town / Community</Label>
          <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Tsrukpe-Tota" className="mt-1" />
        </div>

        {/* Area Code */}
        <div>
          <Label className="text-sm font-medium">Area Code</Label>
          <Input
            value={form.areaCode}
            onChange={(e) => set('areaCode', e.target.value)}
            placeholder="Area code"
            className="mt-1"
          />
          <p className="text-xs text-muted-foreground mt-1">Enter the local area or zone code</p>
        </div>

        {/* GPS Address */}
        <div>
          <Label className="text-sm font-medium flex items-center gap-1">
            <MapPin size={13} className="text-primary" /> GPS Address (GhanaPostGPS)
          </Label>
          <div className="relative mt-1">
            <Input
              value={form.houseNumber}
              onChange={handleGpsChange}
              placeholder="e.g. GS-0294-3453"
              maxLength={14}
              className={`pr-8 font-mono tracking-wider text-sm uppercase ${gpsInputClass()}`}
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
              {gpsIconRight()}
            </div>
          </div>
          <GpsBadge />
        </div>

        {/* P.O. Box */}
        <div>
          <Label className="text-sm font-medium">P.O. Box</Label>
          <Input
            value={form.postalAddress}
            onChange={(e) => set('postalAddress', e.target.value)}
            placeholder="e.g. P.O. Box 123"
            className="mt-1"
          />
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
          {systemDisconnected ? (
            <>
              <div className="mt-1 flex items-center gap-2 border border-destructive/30 rounded-lg px-3 py-2.5 bg-destructive/5">
                <XCircle size={14} className="text-destructive flex-shrink-0" />
                <span className="text-sm font-semibold text-destructive">Disconnected</span>
              </div>
              <p className="text-xs text-destructive mt-1.5 leading-relaxed">
                This customer was disconnected due to unpaid bills. Status cannot be changed to Active until all outstanding debt is cleared via the <strong>Collect Revenue</strong> page.
              </p>
            </>
          ) : (
            <Select value={form.status} onValueChange={(v) => set('status', v)}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
                <SelectItem value="Disconnected">Disconnected</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="col-span-2">
          <Label className="text-sm font-medium">Notes</Label>
          <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Additional notes..." className="mt-1 resize-none" rows={2} />
        </div>
      </div>

      <div className="flex gap-3 pt-1">
        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button type="submit" size="sm" disabled={loading} className="flex-1 bg-primary text-primary-foreground font-bold">
          {loading ? 'Saving...' : customer ? 'Update Customer' : 'Proceed to Payment'}
        </Button>
      </div>
    </form>
  );
}
