import { useEffect, useState, useCallback } from 'react';
import { getPayments, deletePayment, GetPaymentsOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { RefreshCw, Search, Trash2, Printer } from 'lucide-react';
import { toast } from 'sonner';

type Payment = GetPaymentsOutputType['payments'][0];

const formatDate = (d?: string) => {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  return isNaN(date.getTime()) ? d : date.toLocaleDateString();
};

const methodColor: Record<string, string> = {
  'Cash': 'bg-green-100 text-green-700',
  'Mobile Money': 'bg-purple-100 text-purple-700',
  'Bank Transfer': 'bg-blue-100 text-blue-700',
};

export default function RecordsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getPayments({ limit: 200 });
      setPayments(res.payments);
      setLastUpdated(new Date());
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await getPayments({ limit: 200 });
      setPayments(res.payments);
      setLastUpdated(new Date());
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [load]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePayment({ id: deleteTarget.id });
      setPayments((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success('Payment deleted successfully.');
    } catch {
      toast.error('Failed to delete payment.');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const filtered = payments.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !q || p.fullName?.toLowerCase().includes(q) || p.receiptNumber?.toLowerCase().includes(q) || p.housePlotNumber?.toLowerCase().includes(q) || p.collectedBy?.toLowerCase().includes(q);
    const matchType = typeFilter === 'all' || p.paymentType === typeFilter;
    const matchMethod = methodFilter === 'all' || p.paymentMethod === methodFilter;
    return matchSearch && matchType && matchMethod;
  });

  const totalAmount = filtered.reduce((sum, p) => sum + (p.amountPaid ?? 0), 0);

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Print-only header */}
        <div className="hidden print:block text-center border-b-2 border-black pb-4 mb-6">
          <h1 className="text-2xl font-extrabold uppercase tracking-wide">Tsrukpe-Tota WATSAN</h1>
          <p className="text-sm">Water & Sanitation Services</p>
          <p className="text-base font-bold mt-2">Payment History Report</p>
          <p className="text-xs text-gray-500 mt-1">
            {filtered.length} record{filtered.length !== 1 ? 's' : ''} · Total: GHC {totalAmount.toLocaleString('en-GH', { minimumFractionDigits: 2 })} · Generated: {new Date().toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
          </p>
        </div>

        {/* Header */}
        <div className="flex items-start justify-between mb-1 print:hidden">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Payment History</h2>
            <p className="text-sm mt-0.5">
              <span className="text-muted-foreground">{filtered.length} record{filtered.length !== 1 ? 's' : ''} · Total: </span>
              <span className="text-green-600 font-bold">GHC {totalAmount.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</span>
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => window.print()} className="flex items-center gap-1.5 text-xs">
              <Printer size={13} /> Print Report
            </Button>
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing} className="flex items-center gap-1.5 text-xs">
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>
        </div>

        {lastUpdated && (
          <p className="text-xs text-muted-foreground mb-4 print:hidden">Auto-refreshes every 10s · {lastUpdated.toLocaleTimeString()}</p>
        )}

        {/* Filters */}
        <div className="space-y-2 mb-5 print:hidden">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, receipt number, or plot..." className="pl-9 bg-card" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="bg-card"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="Monthly Water Bill">Water Bill</SelectItem>
                <SelectItem value="New Connection Fee">New Connection Fee</SelectItem>
                <SelectItem value="Reconnection Fee">Reconnection Fee</SelectItem>
                <SelectItem value="Sanitation Levy">Sanitation Levy</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Select value={methodFilter} onValueChange={setMethodFilter}>
              <SelectTrigger className="bg-card"><SelectValue placeholder="All Methods" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Methods</SelectItem>
                <SelectItem value="Cash">Cash</SelectItem>
                <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Records */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <p className="text-muted-foreground">No payments found.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((p) => (
              <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    {/* Name & Receipt */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground text-base">{p.fullName || 'N/A'}</span>
                      {p.receiptNumber && (
                        <span className="text-xs text-primary font-mono bg-primary/10 px-2 py-0.5 rounded-full">#{p.receiptNumber}</span>
                      )}
                    </div>

                    {/* Plot · Type · Collected by */}
                    <div className="flex flex-wrap gap-x-3 mt-1 text-xs text-muted-foreground">
                      {p.housePlotNumber && <span>Plot: {p.housePlotNumber}</span>}
                      {p.paymentType && <span>· {p.paymentType}</span>}
                      {p.collectedBy && <span>· Collected by: <span className="font-medium text-foreground">{p.collectedBy}</span></span>}
                    </div>

                    {/* Method & Amount row */}
                    <div className="flex items-center gap-3 mt-2">
                      {p.paymentMethod && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${methodColor[p.paymentMethod] ?? 'bg-muted text-muted-foreground'}`}>
                          {p.paymentMethod}
                        </span>
                      )}
                      <span className="text-green-600 font-bold text-base">GHC {(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</span>
                      {(p.paymentTimestamp || p.paymentDate) && (
                        <span className="text-xs text-muted-foreground ml-auto">
                          {p.paymentTimestamp
                            ? new Date(p.paymentTimestamp).toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
                            : formatDate(p.paymentDate ?? undefined)}
                        </span>
                      )}
                    </div>

                    {p.notes && <p className="text-xs text-muted-foreground italic mt-2">Note: {p.notes}</p>}
                  </div>

                  {/* Delete button */}
                  <button
                    onClick={() => setDeleteTarget(p)}
                    className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0 mt-0.5 print:hidden"
                    title="Delete payment"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Payment Record?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the payment of{' '}
              <strong>GHC {(deleteTarget?.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</strong>{' '}
              from <strong>{deleteTarget?.fullName}</strong> (Receipt: #{deleteTarget?.receiptNumber}).
              This action cannot be undone and will reflect on the dashboard immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
              {deleting ? 'Deleting...' : 'Delete Payment'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
