import { useEffect, useState, useMemo } from 'react';
import { getOwingCustomers, GetOwingCustomersOutputType } from 'zitejs/api';
import { Search, Send, RefreshCw, ChevronDown, ChevronUp, Phone, MapPin, Loader2, CheckSquare, Square, Users, Banknote, WifiOff, PhoneCall, FileText } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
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
    setSelected(allSelected ? new Set() : new Set(filtered.map(c => c.name)));
  };

  const toggle = (name: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  };

  const sendReminders = async (names?: string[]) => {
    setSending(true);
    try {
      const res = await getOwingCustomers({ sendReminders: true, customerNames: names });
      toast.success(`SMS sent to ${res.smsSent} customer(s).${res.smsFailed ? ` ${res.smsFailed} failed.` : ''}`);
      setSelected(new Set());
    } catch {
      toast.error('Failed to send reminders.');
    } finally {
      setSending(false);
    }
  };

  const filteredTotal = useMemo(() => filtered.reduce((s, c) => s + c.totalOwed, 0), [filtered]);

  return (
    <div className="min-h-screen bg-muted">
      <PageHeader />

      <div className="container mx-auto max-w-6xl px-4 -mt-10 relative z-10 pb-10">
        <StatsRow data={data} loading={loading} />

        {/* Main Content Card */}
        <div className="bg-card rounded-2xl border border-border shadow-sm mt-6 overflow-hidden">
          {/* Toolbar */}
          <Toolbar
            search={search}
            onSearch={setSearch}
            loading={loading}
            onRefresh={load}
            sending={sending}
            selectedCount={selected.size}
            hasCustomers={!!data && data.customers.length > 0}
            onSendSelected={() => sendReminders(Array.from(selected))}
            onSendAll={() => sendReminders()}
          />

          {/* Table */}
          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState hasSearch={!!search} />
          ) : (
            <>
              {/* Table Header */}
              <div className="hidden md:grid md:grid-cols-[44px_1.4fr_1fr_100px_110px_110px_110px_90px] gap-1 px-5 py-2.5 bg-muted/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <button onClick={toggleAll} className="flex items-center justify-center" title="Select all">
                  {allSelected ? <CheckSquare size={15} className="text-primary" /> : <Square size={15} />}
                </button>
                <span>Customer Name</span>
                <span>Details</span>
                <span className="text-center">Status</span>
                <span className="text-right">Old Debt</span>
                <span className="text-right">Current Bill</span>
                <span className="text-right font-bold">Total Owed</span>
                <span className="text-center">Actions</span>
              </div>

              {/* Rows */}
              <div className="divide-y divide-border">
                {filtered.map((customer, idx) => (
                  <CustomerRow
                    key={customer.name}
                    customer={customer}
                    isSelected={selected.has(customer.name)}
                    onToggle={() => toggle(customer.name)}
                    index={idx}
                  />
                ))}
              </div>

              {/* Footer */}
              <div className="px-5 py-3.5 bg-muted/30 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Showing <strong className="text-foreground">{filtered.length}</strong> of {data?.customers.length ?? 0} owing customer(s)
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Total Outstanding:</span>
                  <span className="text-lg font-bold text-destructive font-mono">
                    GHC {filteredTotal.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Sub-components ─── */

function PageHeader() {
  return (
    <div className="bg-primary text-primary-foreground pt-8 pb-16 px-4">
      <div className="container mx-auto max-w-6xl">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-primary-foreground/15 p-2.5 rounded-xl">
            <FileText size={22} />
          </div>
          <div>
            <h2 className="text-2xl font-bold">Owing Customers</h2>
            <p className="text-primary-foreground/60 text-sm">
              Outstanding balances & SMS debt reminders
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatsRow({ data, loading }: { data: GetOwingCustomersOutputType | null; loading: boolean }) {
  if (loading || !data) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-[52px] rounded-xl" />)}
      </div>
    );
  }

  const withPhone = data.customers.filter(c => c.phone && c.phone.trim().length >= 9).length;
  const disconnected = data.customers.filter(c => c.status === 'Disconnected').length;
  const active = data.customers.filter(c => c.status === 'Active').length;

  const cards = [
    {
      icon: Users, label: 'Owing Customers', value: String(data.customers.length),
      sub: `${active} active · ${disconnected} disconnected`,
      iconBg: 'bg-primary',
    },
    {
      icon: Banknote, label: 'Total Outstanding', value: `GHC ${data.totalOutstanding.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sub: 'Across all unpaid bills',
      iconBg: 'bg-destructive',
    },
    {
      icon: PhoneCall, label: 'Reachable by SMS', value: String(withPhone),
      sub: `${data.customers.length - withPhone} without phone`,
      iconBg: 'bg-primary/80',
    },
    {
      icon: WifiOff, label: 'Disconnected', value: String(disconnected),
      sub: 'Due to non-payment',
      iconBg: 'bg-destructive/80',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
      {cards.map(c => (
        <div key={c.label} className="bg-card rounded-xl border border-border px-3 py-2.5 shadow-sm flex items-center gap-2.5">
          <div className={`${c.iconBg} w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0`}>
            <c.icon size={14} className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold text-foreground leading-tight">{c.value}</p>
            <p className="text-[10px] text-muted-foreground font-medium truncate">{c.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function Toolbar({
  search, onSearch, loading, onRefresh, sending, selectedCount, hasCustomers, onSendSelected, onSendAll,
}: {
  search: string; onSearch: (v: string) => void; loading: boolean; onRefresh: () => void;
  sending: boolean; selectedCount: number; hasCustomers: boolean; onSendSelected: () => void; onSendAll: () => void;
}) {
  return (
    <div className="px-5 py-3 border-b border-border flex flex-col md:flex-row items-stretch md:items-center gap-3">
      <div className="relative flex-1 max-w-md">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search name, meter, area code, location..."
          value={search}
          onChange={e => onSearch(e.target.value)}
          className="pl-9 h-9 text-sm"
        />
      </div>
      <div className="flex flex-wrap gap-2 ml-auto">
        <button onClick={onRefresh} disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted border border-border text-foreground text-xs font-medium hover:bg-muted/80 transition disabled:opacity-50">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
        {selectedCount > 0 && (
          <button onClick={onSendSelected} disabled={sending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition disabled:opacity-50">
            {sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            SMS {selectedCount} Selected
          </button>
        )}
        <button onClick={onSendAll} disabled={sending || !hasCustomers}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground text-xs font-semibold hover:bg-destructive/90 transition disabled:opacity-50">
          {sending && selectedCount === 0 ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
          SMS All Owing
        </button>
      </div>
    </div>
  );
}

function EmptyState({ hasSearch }: { hasSearch: boolean }) {
  return (
    <div className="py-20 text-center">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
        <Users size={28} className="text-muted-foreground" />
      </div>
      <p className="text-foreground font-semibold text-lg">
        {hasSearch ? 'No results found' : 'All bills are paid!'}
      </p>
      <p className="text-muted-foreground text-sm mt-1 max-w-sm mx-auto">
        {hasSearch ? 'Try adjusting your search to find customers.' : 'There are no customers with outstanding balances at this time.'}
      </p>
    </div>
  );
}

function CustomerRow({ customer, isSelected, onToggle, index }: { customer: OwingCustomer; isSelected: boolean; onToggle: () => void; index: number }) {
  const [open, setOpen] = useState(false);

  const oldDebt = customer.bills.filter(b => b.isOldDebt).reduce((s, b) => s + b.balance, 0);
  const currentBill = customer.bills.filter(b => !b.isOldDebt).reduce((s, b) => s + b.balance, 0);

  const fmtGHC = (v: number) => v > 0 ? `GHC ${v.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—';

  return (
    <div className={`transition-colors ${isSelected ? 'bg-primary/[0.03]' : index % 2 === 0 ? 'bg-transparent' : 'bg-muted/20'}`}>
      {/* Desktop Row */}
      <div
        className="hidden md:grid md:grid-cols-[44px_1.4fr_1fr_100px_110px_110px_110px_90px] gap-1 px-5 py-3 items-center cursor-pointer hover:bg-muted/40 transition-colors"
        onClick={() => setOpen(v => !v)}
      >
        <button onClick={e => { e.stopPropagation(); onToggle(); }} className="flex items-center justify-center">
          {isSelected ? <CheckSquare size={15} className="text-primary" /> : <Square size={15} className="text-muted-foreground/60" />}
        </button>

        <div className="min-w-0">
          <p className="font-semibold text-foreground text-sm truncate">{customer.name}</p>
          <p className="text-[11px] text-muted-foreground truncate">{customer.meterNumber}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-muted-foreground">
          {customer.location && <span className="flex items-center gap-0.5"><MapPin size={10} className="flex-shrink-0" />{customer.location}</span>}
          {customer.phone && <span className="flex items-center gap-0.5"><Phone size={10} className="flex-shrink-0" />{customer.phone}</span>}
          {customer.areaCode && <span className="font-mono">{customer.areaCode}</span>}
        </div>

        <div className="flex justify-center">
          <StatusBadge status={customer.status} />
        </div>

        <p className="text-right text-sm font-mono text-muted-foreground">{fmtGHC(oldDebt)}</p>
        <p className="text-right text-sm font-mono text-foreground">{fmtGHC(currentBill)}</p>
        <p className="text-right text-sm font-bold font-mono text-destructive">{fmtGHC(customer.totalOwed)}</p>

        <div className="flex justify-center">
          {open ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
        </div>
      </div>

      {/* Mobile Row */}
      <MobileRow customer={customer} isSelected={isSelected} onToggle={onToggle} open={open} setOpen={setOpen} oldDebt={oldDebt} currentBill={currentBill} />

      {/* Expanded Detail */}
      {open && <BillDetail customer={customer} oldDebt={oldDebt} currentBill={currentBill} />}
    </div>
  );
}

function MobileRow({ customer, isSelected, onToggle, open, setOpen, oldDebt, currentBill }: {
  customer: OwingCustomer; isSelected: boolean; onToggle: () => void; open: boolean; setOpen: (v: boolean) => void;
  oldDebt: number; currentBill: number;
}) {
  return (
    <div className="md:hidden px-4 py-3" onClick={() => setOpen(!open)}>
      <div className="flex items-start gap-3">
        <button onClick={e => { e.stopPropagation(); onToggle(); }} className="mt-0.5 flex-shrink-0">
          {isSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} className="text-muted-foreground/60" />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-foreground text-sm truncate">{customer.name}</p>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <p className="text-sm font-bold text-destructive font-mono">GHC {customer.totalOwed.toFixed(2)}</p>
              {open ? <ChevronUp size={13} className="text-muted-foreground" /> : <ChevronDown size={13} className="text-muted-foreground" />}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
            <StatusBadge status={customer.status} />
            {customer.meterNumber && <span className="text-[11px] text-muted-foreground">{customer.meterNumber}</span>}
            {customer.phone && <span className="text-[11px] text-muted-foreground flex items-center gap-0.5"><Phone size={9} />{customer.phone}</span>}
          </div>
          {(oldDebt > 0 || currentBill > 0) && (
            <div className="flex gap-3 mt-1.5 text-[11px]">
              {oldDebt > 0 && <span className="text-muted-foreground">Old: <strong className="text-foreground">GHC {oldDebt.toFixed(2)}</strong></span>}
              {currentBill > 0 && <span className="text-muted-foreground">Current: <strong className="text-foreground">GHC {currentBill.toFixed(2)}</strong></span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cls = status === 'Disconnected'
    ? 'bg-destructive/10 text-destructive border-destructive/20'
    : status === 'Active'
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-muted text-muted-foreground border-border';

  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${cls}`}>
      {status || 'Unknown'}
    </span>
  );
}

function BillDetail({ customer, oldDebt, currentBill }: { customer: OwingCustomer; oldDebt: number; currentBill: number }) {
  return (
    <div className="px-5 pb-4 pt-0">
      <div className="bg-muted/40 rounded-xl border border-border overflow-hidden">
        {/* Summary bar */}
        <div className="px-4 py-2.5 bg-muted/60 border-b border-border flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
          <span className="text-muted-foreground">
            Bills: <strong className="text-foreground">{customer.bills.length}</strong>
          </span>
          {oldDebt > 0 && (
            <span className="text-muted-foreground">
              Old Debt: <strong className="text-amber-600">GHC {oldDebt.toFixed(2)}</strong>
            </span>
          )}
          {currentBill > 0 && (
            <span className="text-muted-foreground">
              Current: <strong className="text-foreground">GHC {currentBill.toFixed(2)}</strong>
            </span>
          )}
          <span className="ml-auto text-muted-foreground">
            Total: <strong className="text-destructive">GHC {customer.totalOwed.toFixed(2)}</strong>
          </span>
        </div>

        {/* Bill rows */}
        <div className="divide-y divide-border/50">
          <div className="grid grid-cols-[1fr_80px_80px_80px_60px] gap-1 px-4 py-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            <span>Billing Period</span>
            <span className="text-right">Amount Due</span>
            <span className="text-right">Paid</span>
            <span className="text-right">Balance</span>
            <span className="text-center">Type</span>
          </div>
          {customer.bills.map((bill, i) => {
            const monthLabel = bill.month
              ? new Date(bill.month + 'T00:00:00').toLocaleDateString('en-GH', { year: 'numeric', month: 'short' })
              : '—';
            return (
              <div key={i} className="grid grid-cols-[1fr_80px_80px_80px_60px] gap-1 px-4 py-2 text-xs items-center hover:bg-muted/30 transition-colors">
                <span className="text-foreground font-medium">{monthLabel}</span>
                <span className="text-right font-mono text-muted-foreground">₵{bill.amountDue.toFixed(2)}</span>
                <span className="text-right font-mono text-muted-foreground">₵{bill.amountPaid.toFixed(2)}</span>
                <span className="text-right font-mono font-semibold text-destructive">₵{bill.balance.toFixed(2)}</span>
                <span className="flex justify-center">
                  {bill.isOldDebt ? (
                    <span className="bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide">OLD</span>
                  ) : (
                    <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide">NEW</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
