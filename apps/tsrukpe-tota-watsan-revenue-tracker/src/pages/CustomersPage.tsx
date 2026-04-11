import { useEffect, useState, useCallback } from 'react';
import { getCustomers, GetCustomersOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { UserPlus, Search, Pencil, Trash2, MapPin, Phone, Zap, FileText, Hash, Download } from 'lucide-react';
import { printRegistrationForm } from '@/utils/registrationFormPrint';
import { toast } from 'sonner';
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
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const handleSaved = (saved: Customer) => {
    const isNew = !customers.find((c) => c.id === saved.id);
    setCustomers((prev) => {
      const exists = prev.find((c) => c.id === saved.id);
      return exists ? prev.map((c) => c.id === saved.id ? saved : c) : [saved, ...prev];
    });
    setFormOpen(false);
    if (isNew) {
      setTimeout(() => printRegistrationForm(saved), 400);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    toast.error('Delete is disabled. Please remove customers from the database directly.');
    setDeleteTarget(null);
  };

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    return !q || c.fullName?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || c.phoneNumber?.includes(q) || c.meterNumber?.toLowerCase().includes(q);
  });

  const stats = {
    total: customers.length,
    active: customers.filter((c) => c.status === 'Active').length,
    inactive: customers.filter((c) => c.status === 'Inactive').length,
    disconnected: customers.filter((c) => c.status === 'Disconnected').length,
  };

  const downloadCsv = () => {
    if (filtered.length === 0) { toast.error('No customers to export'); return; }
    const headers = ['Full Name','Phone','Location','GPS Address','Meter Number','Area Code','Postal Address','Connection Type','Status','Date Registered','Notes'];
    const rows = filtered.map((c) => [
      c.fullName ?? '', c.phoneNumber ?? '', c.location ?? '', c.houseNumber ?? '',
      c.meterNumber ?? '', (c as any).areaCode ?? '', c.postalAddress ?? '',
      c.connectionType ?? '', c.status ?? '', c.dateRegistered ?? '', c.notes ?? '',
    ]);
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `customers_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} customers`);
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Customers</h2>
            <p className="text-muted-foreground text-sm mt-0.5">{stats.total} registered · {stats.active} active · {stats.inactive} inactive</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={downloadCsv} className="flex items-center gap-2">
              <Download size={16} /> Export
            </Button>
            <Button onClick={openAdd} className="bg-primary text-primary-foreground font-bold flex items-center gap-2">
              <UserPlus size={16} /> Add Customer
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
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, location, meter, or phone..." className="pl-9 bg-card" />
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
