import { useState, useRef, useEffect } from 'react';
import { getPayments, getCustomers, GetCustomersOutputType, GetPaymentsOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Search, Printer, User, Phone, MapPin, Zap,
  Calendar, CheckCircle, Clock, X,
} from 'lucide-react';
import { toast } from 'sonner';

type Customer = GetCustomersOutputType['customers'][0];
type Payment = GetPaymentsOutputType['payments'][0];

const PERIODS = [
  { label: '1 Month',  value: '1m',  months: 1 },
  { label: '3 Months', value: '3m',  months: 3 },
  { label: '6 Months', value: '6m',  months: 6 },
  { label: '1 Year',   value: '1y',  months: 12 },
  { label: 'All Time', value: 'all', months: 0 },
];

const methodColor: Record<string, string> = {
  'Cash': 'bg-green-100 text-green-700',
  'Mobile Money': 'bg-purple-100 text-purple-700',
  'Bank Transfer': 'bg-blue-100 text-blue-700',
};

function formatDateTime(ts?: string, date?: string) {
  if (ts) {
    return new Date(ts).toLocaleString('en-GH', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
  }
  if (date) {
    const d = new Date(date.includes('T') ? date : date + 'T00:00:00');
    return isNaN(d.getTime()) ? date : d.toLocaleDateString('en-GH', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  return '—';
}

export default function CustomerHistoryPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [period, setPeriod] = useState('1y');

  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([getCustomers({}), getPayments({ limit: 500 })]).then(([c, p]) => {
      setCustomers(c.customers);
      setAllPayments(p.payments);
    }).catch(() => toast.error('Failed to load data.')).finally(() => setDataLoading(false));
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filteredCustomers = searchQuery.trim().length > 0
    ? customers.filter(c => {
        const q = searchQuery.toLowerCase();
        return c.fullName?.toLowerCase().includes(q) || c.meterNumber?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || c.phoneNumber?.includes(q);
      })
    : [];

  // Get payments for selected customer within selected period
  const customerPayments = (() => {
    if (!selectedCustomer) return [];
    const name = selectedCustomer.fullName?.toLowerCase() ?? '';
    const all = allPayments.filter(p => p.fullName?.toLowerCase() === name);

    const sel = PERIODS.find(p => p.value === period);
    if (!sel || sel.months === 0) return all;

    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - sel.months);

    return all.filter(p => {
      const ts = p.paymentTimestamp || (p.paymentDate ? p.paymentDate + 'T00:00:00' : null);
      if (!ts) return false;
      return new Date(ts) >= cutoff;
    });
  })();

  // Sort newest first
  const sortedPayments = [...customerPayments].sort((a, b) => {
    const ta = a.paymentTimestamp || a.paymentDate || '';
    const tb = b.paymentTimestamp || b.paymentDate || '';
    return tb.localeCompare(ta);
  });

  const totalPaid = sortedPayments.reduce((s, p) => s + (p.amountPaid ?? 0), 0);
  const periodLabel = PERIODS.find(p => p.value === period)?.label ?? '';

  const handlePrint = () => {
    if (!selectedCustomer) return;
    window.print();
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="flex items-start justify-between mb-6 print:hidden">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Customer Payment History</h2>
            <p className="text-muted-foreground text-sm mt-1">Search a customer to view & print their payment records</p>
          </div>
          {selectedCustomer && sortedPayments.length > 0 && (
            <Button onClick={handlePrint} className="bg-primary text-primary-foreground flex items-center gap-2 print:hidden">
              <Printer size={15} /> Print Report
            </Button>
          )}
        </div>

        {/* Search + Period */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-5 print:hidden">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Customer search */}
            <div ref={searchRef} className="relative flex-1">
              {selectedCustomer ? (
                <div className="flex items-center justify-between gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <User size={15} className="text-primary flex-shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-foreground">{selectedCustomer.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedCustomer.meterNumber && `Meter: ${selectedCustomer.meterNumber}`}
                        {selectedCustomer.location && ` · ${selectedCustomer.location}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setSelectedCustomer(null); setSearchQuery(''); }}
                    className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                    onFocus={() => setShowDropdown(true)}
                    placeholder={dataLoading ? 'Loading customers...' : `Search ${customers.length} customers by name, meter, phone...`}
                    className="pl-9"
                    disabled={dataLoading}
                  />
                  {showDropdown && searchQuery.trim().length > 0 && (
                    <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                      {filteredCustomers.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-muted-foreground text-center">No customer found</div>
                      ) : (
                        <ul className="max-h-56 overflow-y-auto">
                          {filteredCustomers.map(c => (
                            <li key={c.id}>
                              <button
                                type="button"
                                onClick={() => { setSelectedCustomer(c); setSearchQuery(''); setShowDropdown(false); }}
                                className="w-full text-left px-4 py-3 hover:bg-primary/5 transition-colors border-b border-border last:border-0"
                              >
                                <p className="font-semibold text-sm text-foreground">{c.fullName}</p>
                                <p className="text-xs text-muted-foreground">
                                  {[c.meterNumber && `Meter: ${c.meterNumber}`, c.location, c.phoneNumber].filter(Boolean).join(' · ')}
                                </p>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Period selector */}
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-full sm:w-36 bg-muted">
                <Calendar size={13} className="mr-1 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map(p => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* No customer selected */}
        {!selectedCustomer && (
          <div className="bg-card rounded-2xl border border-border p-14 text-center print:hidden">
            <User size={40} className="text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground">Select a Customer</p>
            <p className="text-sm text-muted-foreground mt-1">Search by name, meter number, or phone to load their payment history</p>
          </div>
        )}

        {/* Results */}
        {selectedCustomer && (
          <>
            {/* ===== SCREEN VIEW ===== */}
            <div className="print:hidden">
              {/* Customer info card */}
              <div className="bg-card rounded-2xl border border-border p-5 mb-4 shadow-sm">
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  <span className="flex items-center gap-1.5 font-bold text-foreground text-base">
                    <User size={15} className="text-primary" /> {selectedCustomer.fullName}
                  </span>
                  {selectedCustomer.phoneNumber && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Phone size={12} /> {selectedCustomer.phoneNumber}
                    </span>
                  )}
                  {selectedCustomer.location && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <MapPin size={12} /> {selectedCustomer.location}
                    </span>
                  )}
                  {selectedCustomer.meterNumber && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Zap size={12} /> {selectedCustomer.meterNumber}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${selectedCustomer.status === 'Active' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {selectedCustomer.status}
                  </span>
                  {selectedCustomer.connectionType && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                      {selectedCustomer.connectionType}
                    </span>
                  )}
                </div>
              </div>

              {/* Summary strip */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
                  <p className="text-2xl font-bold text-foreground">{sortedPayments.length}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Payments</p>
                </div>
                <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm col-span-2">
                  <p className="text-xl font-bold text-primary">GHC {totalPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Total Paid · {periodLabel}</p>
                </div>
              </div>

              {/* Payment list */}
              {sortedPayments.length === 0 ? (
                <div className="bg-card rounded-2xl border border-border p-10 text-center">
                  <Clock size={32} className="text-muted-foreground mx-auto mb-2" />
                  <p className="font-semibold text-foreground">No payments found</p>
                  <p className="text-sm text-muted-foreground mt-1">No payments recorded for {selectedCustomer.fullName} in the last {periodLabel.toLowerCase()}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedPayments.map((p, i) => (
                    <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                              #{p.receiptNumber || `PMT-${String(i + 1).padStart(3, '0')}`}
                            </span>
                            {p.paymentType && (
                              <span className="text-xs text-muted-foreground">{p.paymentType}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-2">
                            {p.paymentMethod && (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${methodColor[p.paymentMethod] ?? 'bg-muted text-muted-foreground'}`}>
                                {p.paymentMethod}
                              </span>
                            )}
                            <span className="font-bold text-primary text-lg">
                              GHC {(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 mt-1.5 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Calendar size={10} /> {formatDateTime(p.paymentTimestamp ?? undefined, p.paymentDate ?? undefined)}
                            </span>
                            {p.collectedBy && <span>Collected by: <span className="font-medium text-foreground">{p.collectedBy}</span></span>}
                          </div>
                          {p.notes && <p className="text-xs italic text-muted-foreground mt-1">Note: {p.notes}</p>}
                        </div>
                        <CheckCircle size={18} className="text-primary flex-shrink-0 mt-1" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ===== PRINT-ONLY REPORT ===== */}
            <div className="hidden print:block text-black font-sans">
              {/* Report header */}
              <div className="text-center border-b-2 border-black pb-4 mb-6">
                <h1 className="text-2xl font-extrabold uppercase tracking-wide">Tsrukpe-Tota WATSAN</h1>
                <p className="text-sm">Water & Sanitation Services</p>
                <p className="text-base font-bold mt-2">Customer Payment History Report</p>
                <p className="text-xs text-gray-500 mt-1">Period: {periodLabel} · Generated: {new Date().toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</p>
              </div>

              {/* Customer details */}
              <div className="border border-gray-300 rounded p-4 mb-6 bg-gray-50">
                <p className="font-bold text-lg">{selectedCustomer.fullName}</p>
                <div className="grid grid-cols-2 gap-1 mt-2 text-sm">
                  {selectedCustomer.phoneNumber && <p><span className="text-gray-500">Phone:</span> {selectedCustomer.phoneNumber}</p>}
                  {selectedCustomer.location && <p><span className="text-gray-500">Location:</span> {selectedCustomer.location}</p>}
                  {selectedCustomer.meterNumber && <p><span className="text-gray-500">Meter No.:</span> {selectedCustomer.meterNumber}</p>}
                  {selectedCustomer.connectionType && <p><span className="text-gray-500">Connection:</span> {selectedCustomer.connectionType}</p>}
                  {selectedCustomer.status && <p><span className="text-gray-500">Status:</span> {selectedCustomer.status}</p>}
                </div>
              </div>

              {/* Summary */}
              <div className="flex gap-6 mb-6 text-center">
                <div className="flex-1 border border-gray-300 rounded p-3">
                  <p className="text-2xl font-bold">{sortedPayments.length}</p>
                  <p className="text-xs text-gray-500">Total Transactions</p>
                </div>
                <div className="flex-1 border border-gray-300 rounded p-3">
                  <p className="text-2xl font-bold">GHC {totalPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-gray-500">Total Amount Paid</p>
                </div>
              </div>

              {/* Payments table */}
              {sortedPayments.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No payment records found for this period.</p>
              ) : (
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-gray-100 border-b-2 border-gray-400">
                      <th className="text-left py-2 px-3 font-semibold">#</th>
                      <th className="text-left py-2 px-3 font-semibold">Receipt No.</th>
                      <th className="text-left py-2 px-3 font-semibold">Date</th>
                      <th className="text-left py-2 px-3 font-semibold">Type</th>
                      <th className="text-left py-2 px-3 font-semibold">Method</th>
                      <th className="text-right py-2 px-3 font-semibold">Amount (GHC)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedPayments.map((p, i) => (
                      <tr key={p.id} className="border-b border-gray-200">
                        <td className="py-2 px-3 text-gray-500">{i + 1}</td>
                        <td className="py-2 px-3 font-mono text-xs">{p.receiptNumber || '—'}</td>
                        <td className="py-2 px-3 text-xs">{formatDateTime(p.paymentTimestamp ?? undefined, p.paymentDate ?? undefined)}</td>
                        <td className="py-2 px-3 text-xs">{p.paymentType || '—'}</td>
                        <td className="py-2 px-3 text-xs">{p.paymentMethod || '—'}</td>
                        <td className="py-2 px-3 text-right font-semibold">{(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</td>
                      </tr>
                    ))}
                    {/* Total row */}
                    <tr className="border-t-2 border-gray-400 font-bold bg-gray-50">
                      <td colSpan={5} className="py-2 px-3 text-right">TOTAL</td>
                      <td className="py-2 px-3 text-right">GHC {totalPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {/* Signature section */}
              <div className="mt-10 grid grid-cols-2 gap-10">
                <div>
                  <div className="border-t border-gray-400 pt-2">
                    <p className="text-xs text-gray-500">Prepared by</p>
                    <p className="text-xs text-gray-500 mt-4">Signature: _______________________</p>
                  </div>
                </div>
                <div>
                  <div className="border-t border-gray-400 pt-2">
                    <p className="text-xs text-gray-500">Date: _______________________</p>
                    <p className="text-xs text-gray-500 mt-4">Official Stamp:</p>
                  </div>
                </div>
              </div>

              <div className="mt-8 text-center text-xs text-gray-400 border-t border-gray-200 pt-3">
                This is an official document from Tsrukpe-Tota WATSAN. © {new Date().getFullYear()} All rights reserved.
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
