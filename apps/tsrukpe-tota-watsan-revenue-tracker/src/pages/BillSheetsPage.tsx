import { useState, useEffect, useCallback, useRef } from 'react';
import { getCustomers, GetCustomersOutputType } from 'zitejs/api';
import { getCustomerBillSheets, GetCustomerBillSheetsOutputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Skeleton } from '@project/components/ui/skeleton';
import { Search, FileText, Printer, ChevronRight, Droplets, User, CreditCard } from 'lucide-react';
import BillSheet, { BillSheetData } from '@/components/BillSheet';

type Customer = GetCustomersOutputType['customers'][0];
type Bill = GetCustomerBillSheetsOutputType['bills'][0];
type CreditPayment = GetCustomerBillSheetsOutputType['creditPayments'][0];

function formatMonth(d?: string) {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  if (isNaN(date.getTime())) return d;
  return `25th ${date.toLocaleDateString('en-GH', { month: 'long' })}, ${date.getFullYear()}`;
}

function statusColor(s?: string) {
  if (s === 'Paid') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  if (s === 'Partial') return 'bg-amber-100 text-amber-700 border-amber-200';
  return 'bg-red-100 text-red-700 border-red-200';
}

export default function BillSheetsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);

  const [bills, setBills] = useState<Bill[]>([]);
  const [customerInfo, setCustomerInfo] = useState<GetCustomerBillSheetsOutputType['customer']>();
  const [loadingBills, setLoadingBills] = useState(false);
  const [creditPayments, setCreditPayments] = useState<CreditPayment[]>([]);

  const [billSheet, setBillSheet] = useState<BillSheetData | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [oldDebtTotal, setOldDebtTotal] = useState(0);
  const [billMonthFilter, setBillMonthFilter] = useState(() => new Date().toISOString().slice(0, 7));
  const billMonthFilterRef = useRef(billMonthFilter);

  // Keep ref in sync
  useEffect(() => { billMonthFilterRef.current = billMonthFilter; }, [billMonthFilter]);

  useEffect(() => {
    getCustomers({}).then(r => {
      setCustomers(r.customers.sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? '')));
      setLoadingCustomers(false);
    });
  }, []);

  const calcPreviousBalance = useCallback((billList: Bill[], currentMonth: string) => {
    // Sum unpaid/partial balance from months BEFORE the current bill's month
    const currentYM = (currentMonth ?? '').slice(0, 7);
    return billList
      .filter(b => {
        const ym = (b.readingMonth ?? '').slice(0, 7);
        const isOldDebt = (b.notes ?? '').includes('Old debt from manual records');
        return !isOldDebt && ym < currentYM && b.billStatus !== 'Paid';
      })
      .reduce((sum, b) => sum + Math.max(0, (b.amountDue ?? 0) - (b.amountPaid ?? 0)), 0);
  }, []);

  const autoOpenBill = useCallback((billList: Bill[], month: string, name: string, customer: GetCustomerBillSheetsOutputType['customer'], debt: number) => {
    const monthBill = billList.find(b => (b.readingMonth ?? '').slice(0, 7) === month && !(b.notes ?? '').includes('Old debt from manual records'));
    if (monthBill) {
      const isOldDebt = false;
      const prevBal = calcPreviousBalance(billList, monthBill.readingMonth ?? '');
      const isDisconnected = customer?.status === 'Disconnected';
      setBillSheet({
        readingId: monthBill.readingId,
        customerName: name,
        meterNumber: customer?.meterNumber,
        location: customer?.location,
        readingMonth: monthBill.readingMonth,
        previousReading: monthBill.previousReading ?? 0,
        currentReading: monthBill.currentReading ?? 0,
        unitsConsumed: monthBill.unitsConsumed ?? 0,
        amountDue: monthBill.amountDue ?? 0,
        recordedBy: monthBill.recordedBy,
        notes: monthBill.notes,
        isOldDebt,
        oldDebtTotal: debt,
        previousBalance: prevBal > 0 ? Math.round(prevBal * 100) / 100 : undefined,
        reconnectionFee: isDisconnected ? 50 : undefined,
      });
      setSheetOpen(true);
    }
  }, [calcPreviousBalance]);

  const selectCustomer = useCallback((name: string) => {
    setSelectedCustomer(name);
    setLoadingBills(true);
    setBills([]);
    setCreditPayments([]);
    getCustomerBillSheets({ customerName: name }).then(r => {
      const loadedBills = r.bills as Bill[];
      setBills(loadedBills);
      setCustomerInfo(r.customer);
      setOldDebtTotal(r.oldDebtTotal);
      setCreditPayments(r.creditPayments);
      setLoadingBills(false);

      // Auto-open the bill sheet for the currently selected month
      const month = billMonthFilterRef.current;
      if (month && month !== 'all') {
        autoOpenBill(loadedBills, month, name, r.customer, r.oldDebtTotal);
      }
    });
  }, [autoOpenBill]);

  const openBillSheet = (bill: Bill) => {
    const isOldDebt = (bill.notes ?? '').includes('Old debt from manual records');
    const prevBal = isOldDebt ? 0 : calcPreviousBalance(bills, bill.readingMonth ?? '');
    const isDisconnected = customerInfo?.status === 'Disconnected';
    setBillSheet({
      readingId: bill.readingId,
      customerName: selectedCustomer ?? '',
      meterNumber: customerInfo?.meterNumber,
      location: customerInfo?.location,
      readingMonth: bill.readingMonth,
      previousReading: bill.previousReading ?? 0,
      currentReading: bill.currentReading ?? 0,
      unitsConsumed: bill.unitsConsumed ?? 0,
      amountDue: bill.amountDue ?? 0,
      recordedBy: bill.recordedBy,
      notes: bill.notes,
      isOldDebt,
      oldDebtTotal: isOldDebt ? 0 : oldDebtTotal,
      previousBalance: prevBal > 0 ? Math.round(prevBal * 100) / 100 : undefined,
      reconnectionFee: !isOldDebt && isDisconnected ? 50 : undefined,
    });
    setSheetOpen(true);
  };

  const handleMonthChange = (month: string) => {
    setBillMonthFilter(month);
    if (!selectedCustomer || !month || month === 'all') return;
    // Find and auto-open a bill for the selected month
    const monthBill = (bills as Bill[]).find(b => (b.readingMonth ?? '').slice(0, 7) === month && !(b.notes ?? '').includes('Old debt from manual records'));
    if (monthBill) {
      const isOldDebt = (monthBill.notes ?? '').includes('Old debt from manual records');
      const prevBal = isOldDebt ? 0 : calcPreviousBalance(bills, monthBill.readingMonth ?? '');
      const isDisconnected = customerInfo?.status === 'Disconnected';
      setBillSheet({
        readingId: monthBill.readingId,
        customerName: selectedCustomer,
        meterNumber: customerInfo?.meterNumber,
        location: customerInfo?.location,
        readingMonth: monthBill.readingMonth,
        previousReading: monthBill.previousReading ?? 0,
        currentReading: monthBill.currentReading ?? 0,
        unitsConsumed: monthBill.unitsConsumed ?? 0,
        amountDue: monthBill.amountDue ?? 0,
        recordedBy: monthBill.recordedBy,
        notes: monthBill.notes,
        isOldDebt,
        oldDebtTotal: isOldDebt ? 0 : oldDebtTotal,
        previousBalance: prevBal > 0 ? Math.round(prevBal * 100) / 100 : undefined,
        reconnectionFee: !isOldDebt && isDisconnected ? 50 : undefined,
      });
      setSheetOpen(true);
    }
  };

  const searchLower = search.toLowerCase().trim();
  const filtered = customers.filter(c => {
    if (!searchLower) return true;
    const name = (c.fullName ?? '').toLowerCase();
    const meter = (c.meterNumber ?? '').toLowerCase();
    const loc = (c.location ?? '').toLowerCase();
    // Match if name contains the search, or search words all appear in name
    const searchWords = searchLower.split(/\s+/);
    const area = ((c as any).areaCode ?? '').toLowerCase();
    const nameMatch = name.includes(searchLower) || searchWords.every(w => name.includes(w));
    return nameMatch || meter.includes(searchLower) || loc.includes(searchLower) || area.includes(searchLower);
  });

  const filteredBills = billMonthFilter === 'all' ? bills : bills.filter(b => (b.readingMonth ?? '').slice(0, 7) === billMonthFilter);

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileText className="text-primary" size={24} />
            Bill Sheets
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Search for a customer to view and print their monthly bill sheets
          </p>
        </div>
        <Input type="month" value={billMonthFilter === 'all' ? '' : billMonthFilter} onChange={e => handleMonthChange(e.target.value || 'all')} className="w-40 bg-card" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left panel — customer list */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-3 border-b border-border bg-muted/40">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
                <Input
                  placeholder="Search by name, area code, meter or location…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9 h-9 text-sm"
                />
              </div>
            </div>

            <div className="max-h-[65vh] overflow-y-auto divide-y divide-border">
              {loadingCustomers ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="p-3 flex items-center gap-3">
                    <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                ))
              ) : filtered.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">No customers found</div>
              ) : (
                filtered.map(c => (
                  <button
                    key={c.id}
                    onClick={() => selectCustomer(c.fullName ?? '')}
                    className={`w-full text-left p-3 flex items-center gap-3 hover:bg-muted/60 transition-colors ${
                      selectedCustomer === c.fullName ? 'bg-primary/8 border-l-[3px] border-l-primary' : ''
                    }`}
                  >
                    <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <User size={15} className="text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{c.fullName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {c.meterNumber ?? '—'} · {c.location ?? '—'}
                      </p>
                    </div>
                    <ChevronRight size={14} className="text-muted-foreground shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right panel — bills */}
        <div className="lg:col-span-3">
          {!selectedCustomer ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 flex flex-col items-center justify-center py-24 text-center">
              <Droplets size={40} className="text-muted-foreground/40 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">Select a customer</p>
              <p className="text-xs text-muted-foreground mt-1">Their bill history will appear here</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
              {/* Customer header */}
              <div className="p-4 border-b border-border bg-muted/40">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <User size={18} className="text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-foreground truncate">{selectedCustomer}</h2>
                    <p className="text-xs text-muted-foreground">
                      {customerInfo?.meterNumber ?? '—'} · {customerInfo?.location ?? '—'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bills list */}
              <div className="max-h-[60vh] overflow-y-auto">
                {loadingBills ? (
                  <div className="p-4 space-y-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full rounded-lg" />
                    ))}
                  </div>
                ) : filteredBills.length === 0 ? (
                  <div className="p-12 text-center text-sm text-muted-foreground">
                    {bills.length === 0 ? 'No bill records found for this customer' : 'No bills for this month — pick another month or clear the filter'}
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {filteredBills.map(bill => {
                      const isMeterFee = (bill.notes ?? '').toLowerCase().includes('meter fee') ||
                        ((bill.previousReading ?? 0) === 0 && (bill.currentReading ?? 0) === 0 && (bill.unitsConsumed ?? 0) === 0 && (bill.amountDue ?? 0) <= 2);
                      const isOldDebt = (bill as any).isOldDebt || (bill.notes ?? '').includes('Old debt from manual records');

                      return (
                        <div
                          key={bill.id}
                          className="p-4 flex items-center gap-4 hover:bg-muted/40 transition-colors"
                        >
                          <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${isOldDebt ? 'bg-amber-100' : 'bg-primary/8'}`}>
                            <FileText size={17} className={isOldDebt ? 'text-amber-700' : 'text-primary'} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-foreground">
                                {isOldDebt ? 'Old Debt' : formatMonth(bill.readingMonth)}
                              </p>
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${statusColor(bill.billStatus)}`}>
                                {bill.billStatus ?? 'Unpaid'}
                              </Badge>
                              {isMeterFee && !isOldDebt && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-blue-50 text-blue-600 border-blue-200">
                                  Meter Fee
                                </Badge>
                              )}
                              {isOldDebt && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-amber-50 text-amber-700 border-amber-200">
                                  Manual Record
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {isOldDebt
                                ? `GHC ${(bill.amountDue ?? 0).toFixed(2)} from previous records`
                                : isMeterFee
                                ? 'GHC 2.00 meter fee'
                                : `${bill.unitsConsumed ?? 0} units · GHC ${(bill.amountDue ?? 0).toFixed(2)}`}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openBillSheet(bill)}
                            className="shrink-0 flex items-center gap-1.5 text-xs"
                            disabled={isMeterFee && !isOldDebt}
                          >
                            <Printer size={13} />
                            View Bill
                          </Button>
                        </div>
                      );
                    })}

                    {/* Credit Applied transactions */}
                    {creditPayments.length > 0 && (
                      <>
                        <div className="px-4 py-2 bg-teal-50 border-t border-teal-100">
                          <p className="text-[10px] font-semibold text-teal-700 uppercase tracking-wide">Credit Balance Applied</p>
                        </div>
                        {creditPayments.map(cp => (
                          <div key={cp.id} className="p-4 flex items-center gap-4 bg-teal-50/30">
                            <div className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0 bg-teal-100">
                              <CreditCard size={17} className="text-teal-700" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-foreground">Credit Applied</p>
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-teal-100 text-teal-700 border-teal-200">
                                  Credit
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                GHC {cp.amountPaid.toFixed(2)} · {cp.paymentDate ? new Date(cp.paymentDate + 'T00:00:00').toLocaleDateString('en-GH', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                                {cp.receiptNumber ? ` · #${cp.receiptNumber}` : ''}
                              </p>
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <BillSheet open={sheetOpen} onClose={() => setSheetOpen(false)} data={billSheet} />
    </div>
  );
}
