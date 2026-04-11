import { useEffect, useState, useCallback } from 'react';
import { getPayments, GetPaymentsOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Payment = GetPaymentsOutputType['payments'][0];

const statusColor = (s?: string) =>
  s === 'Confirmed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700';

export default function RecordsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getPayments({ limit: 200 });
      setPayments(res.payments);
      setLastUpdated(new Date());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [load]);

  const filtered = payments.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.fullName?.toLowerCase().includes(q) ||
      p.receiptNumber?.toLowerCase().includes(q) ||
      p.housePlotNumber?.toLowerCase().includes(q) ||
      p.paymentType?.toLowerCase().includes(q)
    );
  });

  const totalAmount = filtered.reduce((sum, p) => sum + (p.amountPaid ?? 0), 0);

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#003580]">Payment Records</h2>
            {lastUpdated && (
              <p className="text-xs text-gray-400 mt-1">Auto-refreshes every 10s · Last updated: {lastUpdated.toLocaleTimeString()}</p>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={load} className="flex items-center gap-2">
            <RefreshCw size={14} /> Refresh
          </Button>
        </div>

        {/* Search */}
        <div className="relative mb-5">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, receipt, plot, or type..." className="pl-9" />
        </div>

        {/* Summary */}
        <div className="bg-[#003580] text-white rounded-xl p-4 mb-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-medium">{filtered.length} payment{filtered.length !== 1 ? 's' : ''} found</span>
          <span className="text-lg font-bold">Total: ₵{totalAmount.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</span>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-lg">No payments found</p>
            <p className="text-sm mt-1">Payments will appear here as they are submitted</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((p) => (
              <div key={p.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-900">{p.fullName || 'N/A'}</p>
                      <Badge className={`text-xs ${statusColor(p.status)}`}>{p.status || 'Pending'}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-gray-500">
                      {p.receiptNumber && <span>Receipt: <span className="font-medium text-gray-700">{p.receiptNumber}</span></span>}
                      {p.housePlotNumber && <span>Plot: {p.housePlotNumber}</span>}
                      {p.phoneNumber && <span>{p.phoneNumber}</span>}
                      {p.paymentDate && <span>{new Date(p.paymentDate).toLocaleDateString()}</span>}
                    </div>
                    <div className="flex flex-wrap gap-x-4 mt-1 text-xs text-gray-500">
                      {p.paymentType && <span className="bg-blue-50 text-[#003580] px-2 py-0.5 rounded-full">{p.paymentType}</span>}
                      {p.paymentMethod && <span className="bg-gray-100 px-2 py-0.5 rounded-full">{p.paymentMethod}</span>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-[#003580]">₵{(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
                {p.notes && <p className="text-xs text-gray-400 mt-2 border-t pt-2">{p.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
