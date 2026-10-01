import { useEffect, useState, useCallback } from 'react';
import { getCustomers, GetCustomersOutputType, submitPayment, sendDisconnectionOtp, saveCustomer } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { UserPlus, Search, Pencil, MapPin, Phone, Zap, FileText, Hash, Printer, BadgeCheck, Loader2, ShieldCheck, CheckCircle } from 'lucide-react';
import { printRegistrationForm } from '@/utils/registrationFormPrint';
import { toast } from 'sonner';
import { getLogoBase64, printBanner, printBaseStyle, openPrintWindow } from '@/utils/printUtils';
import CustomerForm from '@/components/CustomerForm';

type Customer = GetCustomersOutputType['customers'][0];

const statusStyle: Record<string, string> = {
  Active: 'bg-primary/10 text-primary',
  Inactive: 'bg-muted text-muted-foreground',
  Disconnected: 'bg-destructive/10 text-destructive',
};

const connStyle: Record<string, string> = {
  Domestic: 'bg-secondary text-secondary-foreground',
  Commercial: 'bg-accent text-accent-foreground',
  Institutional: 'bg-primary/15 text-primary',
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Customer | undefined>();
  const [feeDialogOpen, setFeeDialogOpen] = useState(false);
  const [feeCollectedBy, setFeeCollectedBy] = useState('');
  const [feeLoading, setFeeLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);

  const REGISTRATION_FEE = 100;

  const load = useCallback(async () => {
    try {
      const res = await getCustomers({});
      setCustomers(res.customers);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setEditTarget(undefined); setFormOpen(true); };
  const openEdit = (c: Customer) => { setEditTarget(c); setFormOpen(true); };

  const [pendingFormData, setPendingFormData] = useState<Customer | null>(null);

  const [otpPhone, setOtpPhone] = useState<string | null>(null);
  const otpPhoneValue = otpPhone ?? (pendingFormData?.phoneNumber ?? '');

  const handleSendFeeOtp = async () => {
    if (!feeCollectedBy.trim()) { toast.error('Enter the staff name first.'); return; }
    if (!otpPhoneValue.trim()) { toast.error("Enter the customer's phone number."); return; }
    setOtpSending(true);
    try {
      const name = pendingFormData?.fullName ?? 'New Registration';
      const res = await sendDisconnectionOtp({ customerName: name, amount: REGISTRATION_FEE, action: 'send', phoneNumber: otpPhoneValue });
      if (res.success) { setOtpSent(true); toast.success("OTP sent to the customer's phone."); }
      else toast.error(res.message);
    } catch { toast.error('Failed to send OTP.'); }
    finally { setOtpSending(false); }
  };

  const handleVerifyFeeOtp = async () => {
    if (!otpCode.trim()) { toast.error('Enter the OTP code.'); return; }
    if (!pendingFormData) return;
    setOtpVerifying(true);
    try {
      const name = pendingFormData.fullName ?? 'New Registration';
      const res = await sendDisconnectionOtp({ customerName: name, amount: REGISTRATION_FEE, action: 'verify', otpCode: otpCode.trim() });
      if (!res.success) { toast.error(res.message); setOtpVerifying(false); return; }

      setFeeLoading(true);

      // 1. Record the fee payment
      await submitPayment({
        fullName: pendingFormData.fullName ?? '',
        housePlotNumber: pendingFormData.location,
        phoneNumber: pendingFormData.phoneNumber,
        amountPaid: REGISTRATION_FEE,
        paymentType: 'New Connection Fee',
        paymentMethod: 'Cash',
        paymentDate: new Date().toISOString().split('T')[0],
        collectedBy: feeCollectedBy.trim(),
        notes: `Registration fee for ${pendingFormData.fullName}`,
      });

      // 2. NOW save the customer to the system
      const saved = await saveCustomer({
        fullName: pendingFormData.fullName ?? '',
        location: pendingFormData.location ?? '',
        phoneNumber: pendingFormData.phoneNumber ?? '',
        email: (pendingFormData as any).email ?? '',
        connectionType: pendingFormData.connectionType ?? 'Domestic',
        status: pendingFormData.status ?? 'Active',
        meterNumber: pendingFormData.meterNumber ?? '',
        dateRegistered: pendingFormData.dateRegistered ?? new Date().toISOString().split('T')[0],
        notes: pendingFormData.notes ?? '',
        postalAddress: pendingFormData.postalAddress ?? '',
        houseNumber: pendingFormData.houseNumber ?? '',
        areaCode: (pendingFormData as any).areaCode ?? '',
      });

      // Add to list
      const finalCustomer = {
        ...pendingFormData,
        id: saved.id,
        meterNumber: saved.meterNumber ?? pendingFormData.meterNumber,
      } as Customer;
      setCustomers(prev => [finalCustomer, ...prev]);

      toast.success('Registration complete! Customer added to the system.');
      setFeeDialogOpen(false);
      setPendingFormData(null);

      // Print registration form
      setTimeout(() => printRegistrationForm(finalCustomer), 400);
    } catch { toast.error('Failed to process. Try again.'); }
    finally { setOtpVerifying(false); setFeeLoading(false); }
  };

  const handleSaved = (saved: Customer) => {
    const isNew = !saved.id; // deferred save returns empty id
    if (isNew) {
      // New customer — details captured but NOT saved yet. Open fee dialog.
      setPendingFormData(saved);
      setFeeCollectedBy('');
      setOtpSent(false);
      setOtpCode('');
      setFormOpen(false);
      setFeeDialogOpen(true);
    } else {
      // Edit — already saved
      setCustomers((prev) => {
        const exists = prev.find((c) => c.id === saved.id);
        return exists ? prev.map((c) => c.id === saved.id ? saved : c) : [saved, ...prev];
      });
      setFormOpen(false);
    }
  };

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    return !q || c.fullName?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || c.phoneNumber?.includes(q) || c.meterNumber?.toLowerCase().includes(q) || (c as any).areaCode?.toLowerCase().includes(q);
  });

  const stats = {
    total: customers.length,
    active: customers.filter((c) => c.status === 'Active').length,
    inactive: customers.filter((c) => c.status === 'Inactive').length,
    disconnected: customers.filter((c) => c.status === 'Disconnected').length,
  };

  const printCustomerList = async () => {
    if (filtered.length === 0) { toast.error('No customers to print'); return; }
    const logoSrc = await getLogoBase64();
    const generatedAt = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
    const TH = `background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:9px;font-weight:700;border:none;`;
    const rows = filtered.map((c, i) => {
      const rowBg = i % 2 === 1 ? 'background:#f5f7fc;-webkit-print-color-adjust:exact;print-color-adjust:exact;' : '';
      const TD = `padding:7px 8px;font-size:10px;border-bottom:1px solid #e5e7eb;${rowBg}`;
      return `<tr>
        <td style="${TD}text-align:center;color:#888;width:28px;">${i + 1}</td>
        <td style="${TD}font-weight:600;">${c.fullName ?? ''}</td>
        <td style="${TD}">${c.phoneNumber ?? '-'}</td>
        <td style="${TD}">${c.location ?? '-'}</td>
        <td style="${TD}">${c.meterNumber ?? '-'}</td>
        <td style="${TD}">${c.connectionType ?? '-'}</td>
        <td style="${TD}text-align:center;"><span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:9px;font-weight:600;${c.status === 'Active' ? 'background:#dcfce7;color:#166534;' : c.status === 'Disconnected' ? 'background:#fee2e2;color:#991b1b;' : 'background:#f3f4f6;color:#6b7280;'}">${c.status ?? '-'}</span></td>
      </tr>`;
    }).join('');

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Customer List</title>
<style>
  ${printBaseStyle()}
  table { border-collapse: collapse; width: 100%; }
  @media print { * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
</style></head><body>
<div class="watermark">WATSAN</div>
${printBanner(logoSrc)}

<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:12px;">
  <div>
    <div style="font-size:15px;font-weight:800;color:#1e3a8a;">Customer List</div>
    <div style="font-size:10px;color:#888;margin-top:2px;">Generated: ${generatedAt}</div>
  </div>
  <div style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 18px;border-radius:8px;text-align:center;">
    <div style="font-size:9px;text-transform:uppercase;letter-spacing:0.5px;opacity:0.8;">Total Customers</div>
    <div style="font-size:20px;font-weight:900;">${filtered.length}</div>
  </div>
</div>

<table>
  <thead><tr>
    <th style="${TH}text-align:center;width:28px;">#</th>
    <th style="${TH}">Full Name</th>
    <th style="${TH}">Phone</th>
    <th style="${TH}">Location</th>
    <th style="${TH}">Meter No.</th>
    <th style="${TH}">Type</th>
    <th style="${TH}text-align:center;">Status</th>
  </tr></thead>
  <tbody>${rows}
    <tr>
      <td colspan="7" style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#eef1f8;padding:9px 10px;font-size:11px;font-weight:800;text-align:right;color:#1e3a8a;border-top:2px solid #1e3a8a;">
        Total: ${filtered.length} customer${filtered.length !== 1 ? 's' : ''}
      </td>
    </tr>
  </tbody>
</table>

<div style="margin-top:18px;text-align:center;font-size:9px;color:#aaa;">
  Tsrukpe-Tota WATSAN &mdash; Water &amp; Sanitation &bull; ${new Date().getFullYear()}
</div>
</body></html>`;

    openPrintWindow(html, 900, 1000);
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4" style={{ backgroundImage: "linear-gradient(rgba(241,245,252,0.85), rgba(241,245,252,0.9)), url('https://images.fillout.com/650474/6zxgdaf1kb/generated-images/dSNphYVcjtsYnsa9cC6QNN/img_NO6Aqm586eux5v75.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Customers</h2>
            <p className="text-muted-foreground text-sm mt-0.5">{stats.total} registered · {stats.active} active · {stats.inactive} inactive</p>
          </div>
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" onClick={printCustomerList} className="flex items-center gap-1.5 text-xs px-3 h-8">
              <Printer size={13} /> Print
            </Button>
            <Button size="sm" onClick={openAdd} className="bg-primary text-primary-foreground font-semibold flex items-center gap-1.5 text-xs px-3 h-8">
              <UserPlus size={13} /> Add
            </Button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-4 gap-2 mb-5">
          {[
            { label: 'Total', value: stats.total, cls: 'text-foreground' },
            { label: 'Active', value: stats.active, cls: 'text-primary' },
            { label: 'Inactive', value: stats.inactive, cls: 'text-muted-foreground' },
            { label: 'Disconnected', value: stats.disconnected, cls: 'text-destructive' },
          ].map((s) => (
            <div key={s.label} className="bg-card rounded-xl border border-border px-2 py-3 text-center shadow-sm">
              <p className={`text-xl font-bold ${s.cls}`}>{s.value}</p>
              <p className="text-[10px] leading-tight text-muted-foreground mt-0.5 break-words">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, area code, location, meter, or phone..." className="pl-9 bg-card" />
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <div key={i} className="h-28 w-full rounded-2xl bg-card animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <UserPlus size={36} className="text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground">No customers yet</p>
            <p className="text-sm text-muted-foreground mt-1">Add your first customer to get started</p>
            <Button onClick={openAdd} className="mt-4 bg-primary text-primary-foreground">Add Customer</Button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <div key={c.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground">{c.fullName}</span>
                      {c.status && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusStyle[c.status] ?? 'bg-muted text-muted-foreground'}`}>
                          {c.status}
                        </span>
                      )}
                      {c.connectionType && (
                        <span className={`text-xs px-2 py-0.5 rounded-full ${connStyle[c.connectionType] ?? 'bg-muted text-muted-foreground'}`}>
                          {c.connectionType}
                        </span>
                      )}
                      {(c as any).creditBalance > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium flex items-center gap-1">
                          <BadgeCheck size={11} /> Credit: GHC {Number((c as any).creditBalance).toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                      {c.location && <span className="flex items-center gap-1"><MapPin size={11} /> {c.location}</span>}
                      {c.phoneNumber && <span className="flex items-center gap-1"><Phone size={11} /> {c.phoneNumber}</span>}
                      {c.meterNumber && <span className="flex items-center gap-1"><Zap size={11} /> Meter: {c.meterNumber}</span>}
                      {c.houseNumber && <span className="flex items-center gap-1 font-mono"><MapPin size={11} className="text-primary" /> GPS: {c.houseNumber}</span>}
                      {(c as any).areaCode && <span className="flex items-center gap-1"><Hash size={11} /> Area: {(c as any).areaCode}</span>}
                      {c.postalAddress && <span className="flex items-center gap-1"><Hash size={11} /> P.O.Box: {c.postalAddress}</span>}
                      {c.dateRegistered && (
                        <span>Registered: {(() => { const d = new Date(c.dateRegistered!.includes('T') ? c.dateRegistered! : c.dateRegistered + 'T00:00:00'); return isNaN(d.getTime()) ? c.dateRegistered : d.toLocaleDateString(); })()}</span>
                      )}
                    </div>
                    {c.notes && <p className="text-xs text-muted-foreground italic mt-1">{c.notes}</p>}
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button onClick={() => printRegistrationForm(c)} className="p-2 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Registration Form">
                      <FileText size={15} />
                    </button>
                    <button onClick={() => openEdit(c)} className="p-2 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Edit">
                      <Pencil size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Registration Fee Payment Dialog ──────────────────────────── */}
      <Dialog open={feeDialogOpen} onOpenChange={setFeeDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <ShieldCheck size={18} className="text-primary" /> Complete Registration
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">Registration Fee (Cash)</p>
              <p className="text-2xl font-black text-primary">GHC {REGISTRATION_FEE.toFixed(2)}</p>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {pendingFormData?.fullName ? <><strong>{pendingFormData.fullName}</strong>'s details have been captured. </> : ''}Collect the registration fee to complete and save the registration. An OTP will be sent to the customer's phone to confirm.
            </p>
            <div>
              <label className="text-sm font-medium">Collected By <span className="text-destructive">*</span></label>
              <Input value={feeCollectedBy} onChange={e => setFeeCollectedBy(e.target.value)} placeholder="Staff name" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Customer Phone Number <span className="text-destructive">*</span></label>
              <Input value={otpPhoneValue} onChange={e => setOtpPhone(e.target.value)} placeholder="e.g. 0241234567" type="tel" className="mt-1" disabled={otpSent} />
            </div>

            {!otpSent ? (
              <Button type="button" onClick={handleSendFeeOtp} disabled={otpSending || !feeCollectedBy.trim()}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2">
                {otpSending ? <><Loader2 size={14} className="animate-spin" /> Sending OTP…</> : <><Phone size={14} /> Send OTP to Customer</>}
              </Button>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-lg px-3 py-2">
                  <CheckCircle size={13} className="text-primary flex-shrink-0" />
                  <p className="text-xs text-primary font-medium">OTP sent! Ask the customer for the 6-digit code.</p>
                </div>
                <Input value={otpCode} onChange={e => setOtpCode(e.target.value)} placeholder="Enter 6-digit OTP" maxLength={6} className="text-center text-lg font-bold tracking-widest" />
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={handleSendFeeOtp} disabled={otpSending} className="flex-1 text-xs">
                    {otpSending ? 'Resending…' : 'Resend'}
                  </Button>
                  <Button type="button" size="sm" onClick={handleVerifyFeeOtp} disabled={otpVerifying || feeLoading || !otpCode.trim()}
                    className="flex-1 bg-primary text-primary-foreground font-bold text-xs">
                    {otpVerifying || feeLoading ? <><Loader2 size={12} className="animate-spin" /> Verifying…</> : 'Confirm'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Add / Edit Customer Form Dialog ──────────────────────────────── */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTarget ? 'Edit Customer' : 'Add Customer'}</DialogTitle>
          </DialogHeader>
          <CustomerForm
            customer={editTarget}
            onSaved={handleSaved}
            onCancel={() => setFormOpen(false)}
            deferSave={!editTarget}
          />
        </DialogContent>
      </Dialog>

    </div>
  );
}
