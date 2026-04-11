import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getCustomers, deleteCustomer, initializeCharge, verifyPaystackPayment, GetCustomersOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { UserPlus, Search, Pencil, Trash2, MapPin, Phone, Zap, FileText, ExternalLink, Loader2, CheckCircle, CreditCard, AlertCircle } from 'lucide-react';
import { printRegistrationForm } from '@/utils/registrationFormPrint';
import { toast } from 'sonner';
import CustomerForm from '@/components/CustomerForm';

type Customer = GetCustomersOutputType['customers'][0];

const REG_SESSION_KEY = 'watsan_reg_payment_session';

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
  const [searchParams, setSearchParams] = useSearchParams();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Customer | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Registration payment gate state
  const [regPaymentOpen, setRegPaymentOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAmount, setRegAmount] = useState('');
  const [regRedirecting, setRegRedirecting] = useState(false);
  const [regVerifying, setRegVerifying] = useState(false);
  const [regPrefill, setRegPrefill] = useState<{ fullName?: string; phoneNumber?: string } | undefined>();

  const load = useCallback(async () => {
    try {
      const res = await getCustomers({});
      setCustomers(res.customers);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Handle return from Paystack registration payment
  useEffect(() => {
    const regRef = searchParams.get('reg_ref');
    if (!regRef) return;

    const raw = sessionStorage.getItem(REG_SESSION_KEY);
    if (!raw) {
      toast.error('Could not restore registration session. Please try again.');
      setSearchParams({});
      return;
    }

    let session: { name: string; phone: string; amount: number };
    try { session = JSON.parse(raw); }
    catch { toast.error('Invalid session data.'); setSearchParams({}); return; }

    sessionStorage.removeItem(REG_SESSION_KEY);
    setSearchParams({});
    setRegVerifying(true);

    verifyPaystackPayment({
      reference: regRef,
      customerName: session.name,
      phoneNumber: session.phone,
      paymentType: 'New Connection Fee',
      collectedBy: 'Customer (Online)',
    }).then(res => {
      if (res.verified) {
        toast.success(`Registration fee of GHC ${(res.amount ?? 0).toFixed(2)} verified! Please complete the registration form.`, { duration: 6000 });
        setRegPrefill({ fullName: session.name, phoneNumber: session.phone });
        setEditTarget(undefined);
        setFormOpen(true);
      } else {
        toast.error(`Payment not confirmed (status: ${res.status}). Please try again.`, { duration: 8000 });
      }
    }).catch(() => {
      toast.error('Could not verify payment. Please contact support with reference: ' + regRef, { duration: 10000 });
    }).finally(() => setRegVerifying(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAdd = () => {
    setRegName('');
    setRegPhone('');
    setRegAmount('');
    setRegPaymentOpen(true);
  };

  const openEdit = (c: Customer) => { setRegPrefill(undefined); setEditTarget(c); setFormOpen(true); };

  const handleRegPayWithPaystack = async () => {
    if (!regName.trim()) { toast.error('Customer name is required.'); return; }
    if (!regPhone.trim() || regPhone.trim().length < 9) { toast.error('A valid phone number is required.'); return; }
    if (!regAmount || parseFloat(regAmount) <= 0) { toast.error('Enter a valid registration fee amount.'); return; }

    sessionStorage.setItem(REG_SESSION_KEY, JSON.stringify({
      name: regName.trim(),
      phone: regPhone.trim(),
      amount: parseFloat(regAmount),
    }));

    setRegRedirecting(true);
    try {
      const res = await initializeCharge({
        amount: parseFloat(regAmount),
        customerName: regName.trim(),
        paymentType: 'New Connection Fee',
        phone: regPhone.trim(),
        collectedBy: 'Customer (Online)',
        callbackBase: `${window.location.origin}/customers?reg_ref=`,
      });

      if (!res.success || !res.authorizationUrl) {
        toast.error(res.error ?? 'Failed to initialize payment. Please try again.', { duration: 8000 });
        setRegRedirecting(false);
        return;
      }

      window.location.href = res.authorizationUrl;
    } catch {
      toast.error('Network error. Could not reach payment server.', { duration: 8000 });
      setRegRedirecting(false);
    }
  };

  const handleSaved = (saved: Customer) => {
    const isNew = !customers.find((c) => c.id === saved.id);
    setCustomers((prev) => {
      const exists = prev.find((c) => c.id === saved.id);
      return exists ? prev.map((c) => c.id === saved.id ? saved : c) : [saved, ...prev];
    });
    setFormOpen(false);
    setRegPrefill(undefined);
    if (isNew) {
      setTimeout(() => printRegistrationForm(saved), 400);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCustomer({ id: deleteTarget.id });
      setCustomers((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success('Customer deleted.');
    } catch {
      toast.error('Failed to delete customer.');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    return !q || c.fullName?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || c.phoneNumber?.includes(q) || c.meterNumber?.toLowerCase().includes(q);
  });

  const stats = {
    total: customers.length,
    active: customers.filter((c) => c.status === 'Active').length,
    disconnected: customers.filter((c) => c.status === 'Disconnected').length,
  };

  // ── Verifying registration payment ────────────────────────────────────────
  if (regVerifying) {
    return (
      <div className="min-h-screen bg-muted flex items-center justify-center px-4">
        <div className="bg-card rounded-2xl shadow-lg p-8 max-w-sm w-full text-center border border-border space-y-4">
          <div className="flex justify-center">
            <div className="bg-primary/10 rounded-full p-4">
              <Loader2 size={36} className="text-primary animate-spin" />
            </div>
          </div>
          <h2 className="text-lg font-bold text-foreground">Verifying Registration Payment…</h2>
          <p className="text-sm text-muted-foreground">Please wait while we confirm the payment.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Customers</h2>
            <p className="text-muted-foreground text-sm mt-0.5">{stats.total} registered · {stats.active} active</p>
          </div>
          <Button onClick={openAdd} className="bg-primary text-primary-foreground font-bold flex items-center gap-2">
            <UserPlus size={16} /> Add Customer
          </Button>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {[
            { label: 'Total', value: stats.total, cls: 'text-foreground' },
            { label: 'Active', value: stats.active, cls: 'text-primary' },
            { label: 'Disconnected', value: stats.disconnected, cls: 'text-destructive' },
          ].map((s) => (
            <div key={s.label} className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
              <p className={`text-2xl font-bold ${s.cls}`}>{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, location, meter, or phone..." className="pl-9 bg-card" />
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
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
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                      {c.location && <span className="flex items-center gap-1"><MapPin size={11} /> {c.location}</span>}
                      {c.phoneNumber && <span className="flex items-center gap-1"><Phone size={11} /> {c.phoneNumber}</span>}
                      {c.meterNumber && <span className="flex items-center gap-1"><Zap size={11} /> Meter: {c.meterNumber}</span>}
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
                    <button onClick={() => setDeleteTarget(c)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Registration Payment Gate Dialog ─────────────────────────────── */}
      <Dialog open={regPaymentOpen} onOpenChange={(o) => { if (!regRedirecting) setRegPaymentOpen(o); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard size={18} className="text-primary" />
              Registration Fee Payment
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            {/* Info banner */}
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800">
                A <strong>New Connection / Registration Fee</strong> must be paid before a customer can be registered in the system.
              </p>
            </div>

            <div>
              <Label className="text-sm font-medium">Customer Full Name <span className="text-destructive">*</span></Label>
              <Input
                value={regName}
                onChange={e => setRegName(e.target.value)}
                placeholder="e.g. Kwame Asante"
                className="mt-1"
                disabled={regRedirecting}
              />
            </div>

            <div>
              <Label className="text-sm font-medium">Phone Number <span className="text-destructive">*</span></Label>
              <Input
                value={regPhone}
                onChange={e => setRegPhone(e.target.value)}
                placeholder="0XX XXX XXXX"
                className="mt-1"
                disabled={regRedirecting}
              />
              <p className="text-xs text-muted-foreground mt-1">Used for payment confirmation via Mobile Money.</p>
            </div>

            <div>
              <Label className="text-sm font-medium">Registration Fee (GHC) <span className="text-destructive">*</span></Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={regAmount}
                onChange={e => setRegAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1 text-lg font-semibold"
                disabled={regRedirecting}
              />
            </div>

            {/* Info: what happens next */}
            <div className="flex items-start gap-2 bg-primary/5 border border-primary/15 rounded-xl px-4 py-3 text-sm text-primary">
              <CheckCircle size={15} className="flex-shrink-0 mt-0.5" />
              <span>After payment is confirmed, the registration form will open automatically with the customer's details pre-filled.</span>
            </div>

            <Button
              type="button"
              onClick={handleRegPayWithPaystack}
              disabled={regRedirecting}
              className="w-full bg-primary text-primary-foreground font-bold py-5 text-base flex items-center justify-center gap-2"
            >
              {regRedirecting
                ? <><Loader2 size={18} className="animate-spin" /> Opening Paystack…</>
                : <><ExternalLink size={18} /> Pay Registration Fee via Paystack</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Add / Edit Customer Form Dialog ──────────────────────────────── */}
      <Dialog open={formOpen} onOpenChange={(o) => { setFormOpen(o); if (!o) setRegPrefill(undefined); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? 'Edit Customer' : (
                <span className="flex items-center gap-2">
                  <CheckCircle size={16} className="text-primary" />
                  Complete Registration
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          {!editTarget && regPrefill && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 text-sm text-primary -mt-1">
              <CheckCircle size={14} className="flex-shrink-0" />
              <span>Registration fee paid. Fill in the remaining details below.</span>
            </div>
          )}
          <CustomerForm
            customer={editTarget}
            prefill={regPrefill}
            onSaved={handleSaved}
            onCancel={() => { setFormOpen(false); setRegPrefill(undefined); }}
          />
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ─────────────────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Customer?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleteTarget?.fullName}</strong> from the customer list. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
