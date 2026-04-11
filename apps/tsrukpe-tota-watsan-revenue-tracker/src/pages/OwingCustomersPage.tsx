import { useEffect, useState, useMemo } from 'react';
import { getOwingCustomers, GetOwingCustomersOutputType } from 'zite-endpoints-sdk';
import { Search, Send, RefreshCw, ChevronDown, ChevronUp, AlertTriangle, Phone, MapPin, Loader2, CheckSquare, Square } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

type OwingCustomer = GetOwingCustomersOutputType['customers'][0];

export default function OwingCustomersPage() {
  const [data, setData] = useState<GetOwingCustomersOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);

  const load = () => {
    setLoading(true);
    getOwingCustomers({})
      .then(setData)
      .catch(() => toast.error('Failed to load owing customers'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.toLowerCase();
    return data.customers.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.meterNumber.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q) ||
      c.areaCode.toLowerCase().includes(q)
    );
  }, [data, search]);

  const allSelected = filtered.length > 0 && filtered.every(c => selected.has(c.name));

  const toggleAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(c => c.name)));
    }
  };

  const toggle = (name: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const sendReminders = async (names?: string[]) => {
    setSending(true);
    try {
      const res = await getOwingCustomers({
        sendReminders: true,
        customerNames: names,
      });
      toast.success(`SMS sent to ${res.smsSent} customer(s).${res.smsFailed ? ` ${res.smsFailed} failed.` : ''}`);
      setSelected(new Set());
    } catch {
      toast.error('Failed to send reminders.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted">
      {/* Header */}
      <div className="bg-primary text-primary-foreground py-8 px-4">
        <div className="container mx-auto max-w-5xl">
          <h2 className="text-2xl font-bold mb-1">Owing Customers</h2>
          <p className="text-primary-foreground/70 text-sm">
            View all customers with outstanding balances and send SMS reminders
          </p>
        </div>
      </div>

      <div className="container mx-auto max-w-5xl px-4 py-6">
        {/* Summary Cards */}
        <SummaryCards data={data} loading={loading} />

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4 mt-6">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, meter, location, area code..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-card border border-border text-foreground text-sm font-medium hover:bg-muted transition disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            {selected.size > 0 && (
              <button
                onClick={() => sendReminders(Array.from(selected))}
                disabled={sending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition disabled:opacity-50"
              >
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                Send to {selected.size} Selected
              </button>
            )}
            <button
              onClick={() => sendReminders()}
              disabled={sending || !data || data.customers.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-destructive text-destructive-foreground text-sm font-semibold hover:bg-destructive/90 transition disabled:opacity-50"
            >
              {sending && selected.size === 0 ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Send to All
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <AlertTriangle size={40} className="mx-auto text-muted-foreground mb-3" />
            <p className="text-foreground font-semibold">
              {search ? 'No matching customers found' : 'No customers with outstanding balances'}
            </p>
            <p className="text-muted-foreground text-sm mt-1">
              {search ? 'Try a different search term' : 'All bills are up to date!'}
            </p>
          </div>
        ) : (
          <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
            {/* Table Header */}
            <div className="hidden md:grid md:grid-cols-[40px_1fr_120px_120px_120px_100px] gap-2 px-4 py-3 bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              <button onClick={toggleAll} className="flex items-center justify-center">
                {allSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
              </button>
              <span>Customer</span>
              <span className="text-right">Old Debt</span>
              <span className="text-right">Current Bill</span>
              <span className="text-right">Total Owed</span>
              <span className="text-center">Status</span>
            </div>

            {/* Rows */}
            {filtered.map(customer => (
              <CustomerRow
                key={customer.name}
                customer={customer}
                isSelected={selected.has(customer.name)}
                onToggle={() => toggle(customer.name)}
              />
            ))}

            {/* Footer */}
            <div className="px-4 py-3 bg-muted/30 border-t border-border flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{filtered.length} customer(s)</span>
              <span className="text-sm font-bold text-foreground">
                Total: GHC {filtered.reduce((s, c) => s + c.totalOwed, 0).toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCards({ data, loading }: { data: GetOwingCustomersOutputType | null; loading: boolean }) {
  if (loading || !data) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
    );
  }

  const withPhone = data.customers.filter(c => c.phone && c.phone.trim().length >= 9).length;
  const noPhone = data.customers.length - withPhone;
  const disconnected = data.customers.filter(c => c.status === 'Disconnected').length;

  const cards = [
    { label: 'Owing Customers', value: String(data.customers.length), color: 'text-foreground' },
    { label: 'Total Outstanding', value: `GHC ${data.totalOutstanding.toFixed(2)}`, color: 'text-destructive' },
    { label: 'With Phone', value: String(withPhone), color: 'text-primary' },
    { label: 'Disconnected', value: String(disconnected), color: 'text-destructive' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {cards.map(c => (
        <div key={c.label} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
          <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
          <p className="text-xs text-muted-foreground mt-1">{c.label}</p>
        </div>
      ))}
    </div>
  );
}

function CustomerRow({ customer, isSelected, onToggle }: { customer: OwingCustomer; isSelected: boolean; onToggle: () => void }) {
  const [open, setOpen] = useState(false);

  const oldDebt = customer.bills.filter(b => b.isOldDebt).reduce((s, b) => s + b.balance, 0);
  const currentBill = customer.bills.filter(b => !b.isOldDebt).reduce((s, b) => s + b.balance, 0);

  return (
    <div className={`border-b border-border last:border-b-0 transition ${isSelected ? 'bg-primary/5' : ''}`}>
      {/* Main Row */}
      <div
        className="grid grid-cols-[40px_1fr_auto] md:grid-cols-[40px_1fr_120px_120px_120px_100px] gap-2 px-4 py-3 items-center cursor-pointer hover:bg-muted/30"
        onClick={() => setOpen(v => !v)}
      >
        <button
          onClick={e => { e.stopPropagation(); onToggle(); }}
          className="flex items-center justify-center"
        >
          {isSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} className="text-muted-foreground" />}
        </button>

        <div className="min-w-0">
          <p className="font-semibold text-foreground text-sm truncate">{customer.name}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
            {customer.meterNumber && <span>{customer.meterNumber}</span>}
            {customer.location && <span className="flex items-center gap-0.5"><MapPin size={10} />{customer.location}</span>}
            {customer.phone && <span className="flex items-center gap-0.5"><Phone size={10} />{customer.phone}</span>}
            {customer.areaCode && <span>{customer.areaCode}</span>}
          </div>
        </div>

        {/* Desktop amounts */}
        <p className="hidden md:block text-right text-sm font-mono text-muted-foreground">
          {oldDebt > 0 ? `GHC ${oldDebt.toFixed(2)}` : '—'}
        </p>
        <p className="hidden md:block text-right text-sm font-mono text-foreground">
          {currentBill > 0 ? `GHC ${currentBill.toFixed(2)}` : '—'}
        </p>
        <p className="hidden md:block text-right text-sm font-bold font-mono text-destructive">
          GHC {customer.totalOwed.toFixed(2)}
        </p>
        <div className="hidden md:flex justify-center">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
            customer.status === 'Disconnected'
              ? 'bg-destructive/10 text-destructive'
              : customer.status === 'Active'
              ? 'bg-green-100 text-green-700'
              : 'bg-muted text-muted-foreground'
          }`}>
            {customer.status || 'Unknown'}
          </span>
        </div>

        {/* Mobile total + chevron */}
        <div className="md:hidden flex items-center gap-2">
          <p className="text-sm font-bold text-destructive font-mono">GHC {customer.totalOwed.toFixed(2)}</p>
          {open ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
        </div>
      </div>

      {/* Expanded Bills */}
      {open && (
        <div className="px-4 pb-4 pt-1">
          {/* Mobile summary */}
          <div className="md:hidden flex flex-wrap gap-3 text-xs text-muted-foreground mb-3">
            {oldDebt > 0 && <span>Old Debt: <strong className="text-foreground">GHC {oldDebt.toFixed(2)}</strong></span>}
            {currentBill > 0 && <span>Current: <strong className="text-foreground">GHC {currentBill.toFixed(2)}</strong></span>}
            <span className={`px-2 py-0.5 rounded-full font-medium ${
              customer.status === 'Disconnected' ? 'bg-destructive/10 text-destructive' : 'bg-green-100 text-green-700'
            }`}>{customer.status}</span>
          </div>

          <div className="bg-muted/50 rounded-xl overflow-hidden">
            <div className="grid grid-cols-[1fr_90px_90px_90px_70px] gap-1 px-3 py-2 text-xs font-semibold text-muted-foreground border-b border-border">
              <span>Month</span>
              <span className="text-right">Due</span>
              <span className="text-right">Paid</span>
              <span className="text-right">Balance</span>
              <span className="text-center">Type</span>
            </div>
            {customer.bills.map((bill, i) => (
              <div key={i} className="grid grid-cols-[1fr_90px_90px_90px_70px] gap-1 px-3 py-2 text-xs border-b border-border/50 last:border-b-0">
                <span className="text-foreground font-medium">
                  {bill.month ? new Date(bill.month + 'T00:00:00').toLocaleDateString('en-GH', { year: 'numeric', month: 'short' }) : '—'}
                </span>
                <span className="text-right font-mono text-muted-foreground">GHC {bill.amountDue.toFixed(2)}</span>
                <span className="text-right font-mono text-muted-foreground">GHC {bill.amountPaid.toFixed(2)}</span>
                <span className="text-right font-mono font-semibold text-destructive">GHC {bill.balance.toFixed(2)}</span>
                <span className="text-center">
                  {bill.isOldDebt ? (
                    <span className="bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded text-[10px] font-semibold">OLD</span>
                  ) : (
                    <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[10px] font-semibold">CURRENT</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
