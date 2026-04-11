import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getReadings, saveReading,
  getCustomers, checkDisconnect, getCustomerBill, addOldDebt, generateMeterFees, checkMeterFee,
  GetReadingsOutputType, GetCustomersOutputType, GetCustomerBillOutputType,
} from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Gauge, Plus, Search, Trash2, CheckCircle, Clock, AlertCircle, X, UserCheck, Zap, MapPin, Wallet, WifiOff, ArrowRight, Loader2, History } from 'lucide-react';
import { toast } from 'sonner';
import BillSheet, { BillSheetData } from '@/components/BillSheet';

type Reading = GetReadingsOutputType['readings'][0];
type Customer = GetCustomersOutputType['customers'][0];
type CustomerBill = GetCustomerBillOutputType;

const RECONNECTION_FEE = 50;

const RATE = 5;
const METER_FEE = 2;

const statusStyle: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
  Unpaid:  { bg: 'bg-destructive/10', text: 'text-destructive',    icon: <AlertCircle size={12} /> },
  Paid:    { bg: 'bg-primary/10',     text: 'text-primary',        icon: <CheckCircle size={12} /> },
  Partial: { bg: 'bg-amber-100',      text: 'text-amber-700',      icon: <Clock size={12} /> },
};

const blankForm = {
  customerName: '', meterNumber: '', readingMonth: new Date().toISOString().slice(0, 7) + '-01',
  previousReading: '', currentReading: '', recordedBy: '', notes: '',
};

export default function BillingPage() {
  const navigate = useNavigate();
  const [readings, setReadings] = useState<Reading[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Reading | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [billSheet, setBillSheet] = useState<BillSheetData | null>(null);
  const [billSheetOpen, setBillSheetOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [custSearch, setCustSearch] = useState('');
  const [showCustDrop, setShowCustDrop] = useState(false);
  const custRef = useRef<HTMLDivElement>(null);
  const [disconnectedBill, setDisconnectedBill] = useState<CustomerBill | null>(null);
  const [disconnectedBillLoading, setDisconnectedBillLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'new' | 'old'>('new');
  const [meterFeeAlreadyCharged, setMeterFeeAlreadyCharged] = useState(false);
  const [checkingMeterFee, setCheckingMeterFee] = useState(false);

  // Old debt form state
  const blankOldDebt = { customerName: '', meterNumber: '', debtMonth: new Date().toISOString().slice(0, 7) + '-01', amountDue: '', notes: 'Old debt from manual records', recordedBy: '' };
  const [oldDebtForm, setOldDebtForm] = useState(blankOldDebt);
  const [oldDebtCustomer, setOldDebtCustomer] = useState<Customer | null>(null);
  const [oldDebtCustSearch, setOldDebtCustSearch] = useState('');
  const [showOldDebtDrop, setShowOldDebtDrop] = useState(false);
  const [savingOldDebt, setSavingOldDebt] = useState(false);
  const oldDebtCustRef = useRef<HTMLDivElement>(null);

  const doCheckMeterFee = useCallback(async (customerName: string, readingMonth: string) => {
    if (!customerName.trim()) return;
    setCheckingMeterFee(true);
    try {
      const res = await checkMeterFee({ customerName, readingMonth });
      setMeterFeeAlreadyCharged(res.alreadyCharged);
    } catch {
      setMeterFeeAlreadyCharged(false);
    } finally {
      setCheckingMeterFee(false);
    }
  }, []);

  const prev = parseFloat(form.previousReading) || 0;
  const curr = parseFloat(form.currentReading) || 0;
  const units = Math.max(0, curr - prev);
  const effectiveMeterFee = meterFeeAlreadyCharged ? 0 : METER_FEE;
  const billAmt = units * RATE + effectiveMeterFee;

  const isDisconnected = selectedCustomer?.status === 'Disconnected';

  const load = useCallback(async () => {
    try {
      const [r, c] = await Promise.all([getReadings({}), getCustomers({})]);
      setReadings(r.readings);
      setCustomers(c.customers);

      // Background auto-disconnection check — runs silently after data loads
      checkDisconnect({}).then(res => {
        if (res.disconnected > 0) {
          toast.warning(
            `${res.disconnected} customer${res.disconnected > 1 ? 's' : ''} auto-disconnected due to 30+ day overdue bills: ${res.disconnectedNames.join(', ')}`,
            { duration: 8000 }
          );
          // Reload customers so statuses are fresh
          getCustomers({}).then(c2 => setCustomers(c2.customers));
        }
      }).catch(() => {/* silent */});

      // Auto-generate meter fees for inactive customers on/after the 25th
      const today = new Date();
      if (today.getDate() >= 25) {
        generateMeterFees({}).then(res => {
          if (res.generated > 0) {
            toast.success(
              `Auto-generated GHC 2.00 meter fee for ${res.generated} inactive customer${res.generated !== 1 ? 's' : ''}`,
              { duration: 6000 }
            );
            // Reload readings to show the new bills
            getReadings({}).then(r2 => setReadings(r2.readings));
          }
        }).catch(() => {/* silent */});
      }

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (custRef.current && !custRef.current.contains(e.target as Node)) setShowCustDrop(false);
      if (oldDebtCustRef.current && !oldDebtCustRef.current.contains(e.target as Node)) setShowOldDebtDrop(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const filteredCustomers = custSearch.trim()
    ? customers.filter(c =>
        c.fullName?.toLowerCase().includes(custSearch.toLowerCase()) ||
        c.meterNumber?.toLowerCase().includes(custSearch.toLowerCase())
      )
    : [];

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const openAdd = (tab: 'new' | 'old' = 'new') => {
    setSelectedCustomer(null);
    setCustSearch('');
    setForm(blankForm);
    setOldDebtCustomer(null);
    setOldDebtCustSearch('');
    setOldDebtForm(blankOldDebt);
    setMeterFeeAlreadyCharged(false);
    setActiveTab(tab);
    setFormOpen(true);
  };

  const filteredOldDebtCustomers = oldDebtCustSearch.trim()
    ? customers.filter(c =>
        c.fullName?.toLowerCase().includes(oldDebtCustSearch.toLowerCase()) ||
        c.meterNumber?.toLowerCase().includes(oldDebtCustSearch.toLowerCase())
      )
    : [];

  const selectOldDebtCustomer = (c: Customer) => {
    setOldDebtCustomer(c);
    setOldDebtForm(f => ({ ...f, customerName: c.fullName ?? '', meterNumber: c.meterNumber ?? '' }));
    setOldDebtCustSearch('');
    setShowOldDebtDrop(false);
  };

  const setOldDebt = (k: string, v: string) => setOldDebtForm(f => ({ ...f, [k]: v }));

  const handleSaveOldDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldDebtForm.customerName.trim()) { toast.error('Please select a customer.'); return; }
    const amount = parseFloat(oldDebtForm.amountDue);
    if (!amount || amount <= 0) { toast.error('Please enter a valid amount.'); return; }
    setSavingOldDebt(true);
    try {
      await addOldDebt({
        customerName: oldDebtForm.customerName,
        meterNumber: oldDebtForm.meterNumber,
        debtMonth: oldDebtForm.debtMonth,
        amountDue: amount,
        notes: oldDebtForm.notes,
        recordedBy: oldDebtForm.recordedBy,
      });
      toast.success(`Old debt of GHC ${amount.toFixed(2)} added for ${oldDebtForm.customerName}`);
      setOldDebtCustomer(null);
      setOldDebtCustSearch('');
      setOldDebtForm(blankOldDebt);
      load();
    } catch {
      toast.error('Failed to save old debt.');
    } finally {
      setSavingOldDebt(false);
    }
  };

  const selectCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    setForm(f => ({ ...f, customerName: c.fullName ?? '', meterNumber: c.meterNumber ?? '' }));
    setCustSearch('');
    setShowCustDrop(false);
    setDisconnectedBill(null);
    setMeterFeeAlreadyCharged(false);
    if (c.fullName) {
      doCheckMeterFee(c.fullName, form.readingMonth);
    }
    if (c.status === 'Disconnected' && c.fullName) {
      setDisconnectedBillLoading(true);
      getCustomerBill({ customerName: c.fullName })
        .then(res => setDisconnectedBill(res))
        .catch(() => setDisconnectedBill(null))
        .finally(() => setDisconnectedBillLoading(false));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDisconnected) return;
    if (!form.customerName.trim()) { toast.error('Customer name is required.'); return; }
    if (!form.currentReading) { toast.error('Current reading is required.'); return; }
    if (curr < prev) { toast.error('Current reading cannot be less than previous reading.'); return; }
    setSaving(true);
    try {
      const res = await saveReading({
        customerName: form.customerName,
        meterNumber: form.meterNumber,
        readingMonth: form.readingMonth,
        previousReading: prev,
        currentReading: curr,
        recordedBy: form.recordedBy,
        notes: form.notes,
      });
      toast.success(`Bill recorded — GHC ${Math.round(res.amountDue)} for ${res.unitsConsumed} units`);
      setBillSheet({
        readingId: res.id,
        customerName: form.customerName,
        meterNumber: form.meterNumber,
        location: selectedCustomer?.location ?? undefined,
        readingMonth: form.readingMonth,
        previousReading: prev,
        currentReading: curr,
        unitsConsumed: res.unitsConsumed,
        amountDue: res.amountDue,
        recordedBy: form.recordedBy,
        notes: form.notes,
        generatedAt: new Date().toLocaleString('en-GH'),
      });
      setBillSheetOpen(true);
      setFormOpen(false);
      load();
    } catch {
      toast.error('Failed to save reading.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    toast.error('Delete is disabled. Please remove readings from the database directly.');
    setDeleteTarget(null);
  };

  const filtered = readings.filter(r => {
    const q = search.toLowerCase();
    const matchSearch = !q || r.customerName?.toLowerCase().includes(q) || r.meterNumber?.toLowerCase().includes(q) || String(r.readingId ?? '').toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || r.billStatus === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalDue = filtered.filter(r => r.billStatus !== 'Paid').reduce((s, r) => s + (r.amountDue ?? 0), 0);
  const unpaidCount = readings.filter(r => r.billStatus === 'Unpaid').length;
  const totalBilled = readings.reduce((s, r) => s + (r.amountDue ?? 0), 0);

  const formatMonth = (d?: string) => {
    if (!d) return '—';
    const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
    if (isNaN(date.getTime())) return d;
    const month = date.toLocaleDateString('en-GH', { month: 'long' });
    const year = date.getFullYear();
    return `25th ${month}, ${year}`;
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Water Billing</h2>
            <p className="text-muted-foreground text-sm mt-0.5">1 unit = GHC {RATE}.00 + GHC {METER_FEE}.00 meter fee · Track meter readings & bills</p>
          </div>
          <div className="flex gap-1.5 flex-wrap justify-end">
            <Button onClick={() => openAdd('old')} variant="outline" size="sm" className="font-semibold flex items-center gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-50 text-xs">
              <History size={13} /> Old Debt
            </Button>
            <Button onClick={() => openAdd('new')} size="sm" className="bg-primary text-primary-foreground font-bold flex items-center gap-1.5 text-xs">
              <Plus size={13} /> Record Reading
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
            <p className="text-2xl font-bold text-foreground">{readings.length}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Total Bills</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
            <p className="text-2xl font-bold text-destructive">{unpaidCount}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Unpaid</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
            <p className="text-lg font-bold text-primary">GHC {totalBilled.toFixed(2)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Total Billed</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search customer or meter..." className="pl-8 bg-card" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="Unpaid">Unpaid</SelectItem>
              <SelectItem value="Paid">Paid</SelectItem>
              <SelectItem value="Partial">Partial</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Outstanding summary bar */}
        {filtered.some(r => r.billStatus !== 'Paid') && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 mb-4 flex justify-between items-center">
            <span className="text-sm text-destructive font-medium">Outstanding Balance</span>
            <span className="text-base font-bold text-destructive">GHC {totalDue.toFixed(2)}</span>
          </div>
        )}

        {/* Readings list */}
        {loading ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <Gauge size={36} className="text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground">No readings found</p>
            <p className="text-sm text-muted-foreground mt-1">Record the first meter reading to get started</p>
            <Button onClick={() => openAdd('new')} className="mt-4 bg-primary text-primary-foreground">Record Reading</Button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(r => {
              const st = statusStyle[r.billStatus ?? 'Unpaid'] ?? statusStyle.Unpaid;
              const paid = r.amountPaid ?? 0;
              const due = r.amountDue ?? 0;
              const balance = Math.max(0, due - paid);
              return (
                <div key={r.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground">{r.customerName || 'Unknown'}</span>
                        {r.readingId && <span className="text-xs font-mono bg-muted text-muted-foreground px-2 py-0.5 rounded-full">{r.readingId}</span>}
                        <span className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${st.bg} ${st.text}`}>
                          {st.icon} {r.billStatus ?? 'Unpaid'}
                        </span>
                      </div>
                      <div className="flex gap-x-4 mt-1 text-xs text-muted-foreground flex-wrap">
                        {r.meterNumber && <span className="flex items-center gap-1"><Zap size={10} /> {r.meterNumber}</span>}
                        <span>{formatMonth(r.readingMonth)}</span>
                        {r.recordedBy && <span>By: {r.recordedBy}</span>}
                      </div>
                      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                        {[
                          { label: 'Prev Reading', value: String(Math.round(r.previousReading ?? 0)).padStart(4, '0') },
                          { label: 'Curr Reading', value: String(Math.round(r.currentReading ?? 0)).padStart(4, '0') },
                          { label: 'Units Used', value: Math.round(r.unitsConsumed ?? 0).toString(), highlight: true },
                          { label: 'Bill (GHC)', value: Math.round(due).toString(), highlight: true },
                        ].map(item => (
                          <div key={item.label} className={`rounded-lg p-2 ${item.highlight ? 'bg-primary/10' : 'bg-muted'}`}>
                            <p className={`text-sm font-bold ${item.highlight ? 'text-primary' : 'text-foreground'}`}>{item.value}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{item.label}</p>
                          </div>
                        ))}
                      </div>
                      {paid > 0 && (
                        <div className="mt-3 bg-muted rounded-xl p-3 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1 text-muted-foreground"><Wallet size={11} /> Amount Paid</span>
                            <span className="font-semibold text-primary">GHC {paid.toFixed(2)}</span>
                          </div>
                          {balance > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">Balance Remaining</span>
                              <span className="font-bold text-destructive">GHC {balance.toFixed(2)}</span>
                            </div>
                          )}
                          <div className="w-full bg-border rounded-full h-1.5 mt-1">
                            <div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, (paid / due) * 100)}%` }} />
                          </div>
                        </div>
                      )}
                    </div>
                    <button onClick={() => setDeleteTarget(r)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0" title="Delete">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Record Reading Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{activeTab === 'old' ? 'Add Old Debt' : 'Record Meter Reading'}</DialogTitle>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={v => setActiveTab(v as 'new' | 'old')} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-4">
              <TabsTrigger value="new" className="flex items-center gap-1.5">
                <Gauge size={14} /> New Reading
              </TabsTrigger>
              <TabsTrigger value="old" className="flex items-center gap-1.5">
                <History size={14} /> Add Old Debt
              </TabsTrigger>
            </TabsList>

            {/* ── ADD OLD DEBT TAB ── */}
            <TabsContent value="old">
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-4 flex items-start gap-2">
                <History size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-800 leading-relaxed">
                  Use this to enter <strong>existing debt</strong> from your manual records before going live. This creates an unpaid bill the customer will need to settle.
                </p>
              </div>

              <form onSubmit={handleSaveOldDebt} className="space-y-4">
                {/* Customer */}
                <div>
                  <Label className="text-sm font-medium mb-1 block">Customer <span className="text-destructive">*</span></Label>
                  {oldDebtCustomer ? (
                    <div className="flex items-center justify-between gap-2 border rounded-xl px-3 py-2.5 bg-primary/5 border-primary/20">
                      <div className="flex items-center gap-2">
                        <UserCheck size={16} className="text-primary flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">{oldDebtCustomer.fullName}</p>
                          <p className="text-xs text-muted-foreground">{oldDebtCustomer.meterNumber ?? 'No meter'} · {oldDebtCustomer.location ?? ''}</p>
                        </div>
                      </div>
                      <button type="button" onClick={() => { setOldDebtCustomer(null); setOldDebt('customerName', ''); setOldDebt('meterNumber', ''); }} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div ref={oldDebtCustRef} className="relative">
                      <div className="relative">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                        <Input value={oldDebtCustSearch} onChange={e => { setOldDebtCustSearch(e.target.value); setShowOldDebtDrop(true); }} onFocus={() => setShowOldDebtDrop(true)}
                          placeholder={`Search ${customers.length} customers...`} className="pl-8" />
                      </div>
                      {showOldDebtDrop && oldDebtCustSearch.trim().length > 0 && (
                        <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                          {filteredOldDebtCustomers.length === 0 ? (
                            <div className="px-4 py-3 text-sm text-muted-foreground text-center">No match found</div>
                          ) : (
                            <ul className="max-h-48 overflow-y-auto">
                              {filteredOldDebtCustomers.map(c => (
                                <li key={c.id}>
                                  <button type="button" onClick={() => selectOldDebtCustomer(c)} className="w-full text-left px-4 py-3 hover:bg-primary/5 transition-colors border-b border-border last:border-0">
                                    <p className="font-semibold text-sm text-foreground">{c.fullName}</p>
                                    <p className="text-xs text-muted-foreground">{c.meterNumber ? `Meter: ${c.meterNumber}` : ''} {c.location ?? ''}</p>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                      {!oldDebtCustomer && (
                        <Input value={oldDebtForm.customerName} onChange={e => setOldDebt('customerName', e.target.value)} placeholder="Or type name manually..." className="mt-2 text-sm" />
                      )}
                    </div>
                  )}
                </div>

                {/* Amount + Month */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm font-medium">Amount Owed (GHC) <span className="text-destructive">*</span></Label>
                    <Input type="number" min="0.01" step="0.01" value={oldDebtForm.amountDue} onChange={e => setOldDebt('amountDue', e.target.value)} placeholder="e.g. 80.00" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Month of Debt</Label>
                    <Input type="month" value={oldDebtForm.debtMonth.slice(0, 7)} onChange={e => setOldDebt('debtMonth', e.target.value + '-01')} className="mt-1" />
                  </div>
                </div>

                {/* Preview */}
                {parseFloat(oldDebtForm.amountDue) > 0 && (
                  <div className="bg-destructive/5 border border-destructive/20 rounded-xl px-4 py-3 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground font-medium">Unpaid bill will be created for</span>
                    <span className="text-lg font-black text-destructive">GHC {parseFloat(oldDebtForm.amountDue).toFixed(2)}</span>
                  </div>
                )}

                <div>
                  <Label className="text-sm font-medium">Recorded By</Label>
                  <Input value={oldDebtForm.recordedBy} onChange={e => setOldDebt('recordedBy', e.target.value)} placeholder="Staff name" className="mt-1" />
                </div>
                <div>
                  <Label className="text-sm font-medium">Note</Label>
                  <Textarea value={oldDebtForm.notes} onChange={e => setOldDebt('notes', e.target.value)} className="mt-1 resize-none" rows={2} />
                </div>

                <div className="flex gap-3 pt-1">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setFormOpen(false)} disabled={savingOldDebt}>Cancel</Button>
                  <Button type="submit" disabled={savingOldDebt} className="flex-1 bg-destructive text-destructive-foreground font-bold">
                    {savingOldDebt ? <><Loader2 size={14} className="animate-spin mr-1" />Saving...</> : 'Add Old Debt'}
                  </Button>
                </div>
              </form>
            </TabsContent>

            {/* ── NEW READING TAB ── */}
            <TabsContent value="new">
          <form onSubmit={handleSave} className="space-y-5 pt-1">
            {/* Customer search */}
            <div>
              <Label className="text-sm font-medium mb-1 block">Customer <span className="text-destructive">*</span></Label>
              {selectedCustomer ? (
                <div>
                  <div className={`flex items-center justify-between gap-2 border rounded-xl px-3 py-2.5 ${isDisconnected ? 'bg-destructive/5 border-destructive/30' : 'bg-primary/5 border-primary/20'}`}>
                    <div className="flex items-center gap-2">
                      {isDisconnected
                        ? <WifiOff size={16} className="text-destructive flex-shrink-0" />
                        : <UserCheck size={16} className="text-primary flex-shrink-0" />
                      }
                      <div>
                        <p className="text-sm font-semibold text-foreground">{selectedCustomer.fullName}</p>
                        <div className="flex gap-2 text-xs text-muted-foreground">
                          {selectedCustomer.meterNumber && <span className="flex items-center gap-1"><Zap size={9} />{selectedCustomer.meterNumber}</span>}
                          {selectedCustomer.location && <span className="flex items-center gap-1"><MapPin size={9} />{selectedCustomer.location}</span>}
                          {isDisconnected && <span className="font-semibold text-destructive">DISCONNECTED</span>}
                        </div>
                      </div>
                    </div>
                    <button type="button" onClick={() => { setSelectedCustomer(null); set('customerName', ''); set('meterNumber', ''); }} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                      <X size={14} />
                    </button>
                  </div>

                  {/* Disconnection block banner */}
                  {isDisconnected && (
                    disconnectedBillLoading ? (
                      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground animate-pulse py-2 px-1">
                        <Loader2 size={12} className="animate-spin" /> Checking account status...
                      </div>
                    ) : (disconnectedBill?.balance ?? 0) > 0 ? (
                      disconnectedBill?.meterFeeOnly ? (
                        /* Meter-fee-only debt — no reconnection fee needed */
                        <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
                          <div className="flex items-center gap-2">
                            <WifiOff size={16} className="text-amber-700 flex-shrink-0" />
                            <p className="text-sm font-bold text-amber-800">Outstanding Meter Fee — No Reconnection Fee</p>
                          </div>
                          <p className="text-xs text-amber-700 leading-relaxed">
                            This inactive customer has unpaid meter fees. <strong>No reconnection fee applies</strong> — only the outstanding meter fee needs to be paid.
                          </p>
                          <div className="bg-white border border-amber-200 rounded-lg overflow-hidden">
                            <div className="divide-y divide-amber-100">
                              <div className="flex items-center justify-between px-3 py-2.5">
                                <p className="text-xs font-semibold text-foreground">
                                  Outstanding Meter Fees
                                  {disconnectedBill?.billCount && disconnectedBill.billCount > 1 && (
                                    <span className="text-[10px] text-muted-foreground font-normal ml-1">({disconnectedBill.billCount} months)</span>
                                  )}
                                </p>
                                <span className="text-sm font-bold text-amber-700">GHC {disconnectedBill!.balance!.toFixed(2)}</span>
                              </div>
                              <div className="flex items-center justify-between px-3 py-2.5">
                                <p className="text-xs font-semibold text-foreground">Reconnection Fee</p>
                                <span className="text-sm font-bold text-green-700">Not applicable ✓</span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(`/pay?customer=${encodeURIComponent(selectedCustomer?.fullName ?? '')}`)}
                            className="w-full flex items-center justify-center gap-2 bg-amber-600 text-white font-bold py-3 rounded-xl text-sm hover:opacity-90 transition-opacity"
                          >
                            Pay Meter Fee
                            <ArrowRight size={15} />
                          </button>
                        </div>
                      ) : (
                      /* System-disconnected: has real water usage debt → debt + GHC 50 fee */
                      <div className="mt-3 bg-destructive/5 border border-destructive/30 rounded-xl p-4 space-y-3">
                        <div className="flex items-center gap-2">
                          <WifiOff size={16} className="text-destructive flex-shrink-0" />
                          <p className="text-sm font-bold text-destructive">Customer Disconnected — Payment Required</p>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          This customer was disconnected due to overdue bills. Pay the outstanding debt and reconnection fee to reactivate.
                        </p>
                        <div className="bg-card border border-border rounded-lg overflow-hidden">
                          <div className="divide-y divide-border">
                            <div className="flex items-center justify-between px-3 py-2.5">
                              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <span className="bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex-shrink-0 flex items-center justify-center font-bold text-[9px]">1</span>
                                Outstanding Water Bill Debt
                                {disconnectedBill?.billCount && disconnectedBill.billCount > 1 && (
                                  <span className="text-[10px] text-muted-foreground font-normal">({disconnectedBill.billCount} bills)</span>
                                )}
                              </p>
                              <span className="text-sm font-bold text-destructive">GHC {disconnectedBill!.balance!.toFixed(2)}</span>
                            </div>
                            <div className="flex items-center justify-between px-3 py-2.5">
                              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <span className="bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex-shrink-0 flex items-center justify-center font-bold text-[9px]">2</span>
                                Reconnection Fee
                              </p>
                              <span className="text-sm font-bold text-destructive">GHC {RECONNECTION_FEE}.00</span>
                            </div>
                            <div className="flex items-center justify-between px-3 py-3 bg-destructive/5">
                              <p className="text-sm font-bold text-foreground">Total to Pay</p>
                              <span className="text-base font-black text-destructive">
                                GHC {(disconnectedBill!.balance! + RECONNECTION_FEE).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/pay?customer=${encodeURIComponent(selectedCustomer?.fullName ?? '')}`)}
                          className="w-full flex items-center justify-center gap-2 bg-destructive text-destructive-foreground font-bold py-3 rounded-xl text-sm hover:opacity-90 transition-opacity"
                        >
                          <WifiOff size={15} />
                          Process Reconnection Payment
                          <ArrowRight size={15} />
                        </button>
                      </div>
                      )
                    ) : (
                      /* Staff-registered as Disconnected: no debt, no reconnection fee */
                      <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center gap-2">
                          <WifiOff size={16} className="text-amber-700 flex-shrink-0" />
                          <p className="text-sm font-bold text-amber-800">Account Marked as Disconnected — No Outstanding Balance</p>
                        </div>
                        <p className="text-xs text-amber-700 leading-relaxed">
                          This account was manually set as <strong>Disconnected</strong> during registration with no outstanding debt. <strong>No reconnection fee applies.</strong>
                        </p>
                        <div className="bg-white border border-amber-200 rounded-lg px-3 py-2.5 flex items-center justify-between">
                          <span className="text-xs font-semibold text-amber-800">Outstanding Balance</span>
                          <span className="text-sm font-bold text-green-700">None ✓</span>
                        </div>
                        <div className="bg-white border border-amber-200 rounded-lg px-3 py-2.5 flex items-center justify-between">
                          <span className="text-xs font-semibold text-amber-800">Reconnection Fee</span>
                          <span className="text-sm font-bold text-green-700">Not applicable ✓</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/pay?customer=${encodeURIComponent(selectedCustomer?.fullName ?? '')}`)}
                          className="w-full flex items-center justify-center gap-2 bg-amber-600 text-white font-bold py-3 rounded-xl text-sm hover:opacity-90 transition-opacity"
                        >
                          Process Payment to Reactivate
                          <ArrowRight size={15} />
                        </button>
                        <p className="text-[10px] text-amber-600 text-center">
                          Any payment on the payment page will reactivate this account
                        </p>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div ref={custRef} className="relative">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input value={custSearch} onChange={e => { setCustSearch(e.target.value); setShowCustDrop(true); }} onFocus={() => setShowCustDrop(true)}
                      placeholder={`Search ${customers.length} registered customers...`} className="pl-8" />
                  </div>
                  {showCustDrop && custSearch.trim().length > 0 && (
                    <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                      {filteredCustomers.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-muted-foreground text-center">No match — fill manually below</div>
                      ) : (
                        <ul className="max-h-48 overflow-y-auto">
                          {filteredCustomers.map(c => (
                            <li key={c.id}>
                              <button type="button" onClick={() => selectCustomer(c)} className="w-full text-left px-4 py-3 hover:bg-primary/5 transition-colors border-b border-border last:border-0">
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <p className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                                      {c.status === 'Disconnected' && <WifiOff size={12} className="text-destructive flex-shrink-0" />}
                                      {c.fullName}
                                    </p>
                                    <p className="text-xs text-muted-foreground">{c.meterNumber ? `Meter: ${c.meterNumber}` : ''} {c.location ?? ''}</p>
                                  </div>
                                  {c.status === 'Disconnected' && (
                                    <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/10 text-destructive font-medium flex-shrink-0">Disconnected</span>
                                  )}
                                </div>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  {!selectedCustomer && (
                    <div className="mt-2 space-y-2">
                      <Input value={form.customerName} onChange={e => set('customerName', e.target.value)} placeholder="Or type name manually..." className="text-sm" />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Rest of form — hidden/disabled when disconnected */}
            {!isDisconnected && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm font-medium">Meter Number</Label>
                    <Input value={form.meterNumber} onChange={e => set('meterNumber', e.target.value)} placeholder="e.g. MT-001" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Billing Month</Label>
                    <Input type="month" value={form.readingMonth.slice(0, 7)} onChange={e => {
                      const newMonth = e.target.value + '-01';
                      set('readingMonth', newMonth);
                      if (form.customerName.trim()) doCheckMeterFee(form.customerName, newMonth);
                    }} className="mt-1" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm font-medium">Previous Reading</Label>
                    <Input type="number" min="0" step="1" value={form.previousReading} onChange={e => set('previousReading', e.target.value)} placeholder="0000" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Current Reading <span className="text-destructive">*</span></Label>
                    <Input type="number" min="0" step="1" value={form.currentReading} onChange={e => set('currentReading', e.target.value)} placeholder="0000" className="mt-1" />
                  </div>
                </div>

                {(units > 0 || form.currentReading) && (
                  <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 space-y-3">
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div>
                        <p className="text-xs text-muted-foreground">Units Consumed</p>
                        <p className="text-xl font-bold text-foreground mt-0.5">{Math.round(units)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Rate / Unit</p>
                        <p className="text-xl font-bold text-foreground mt-0.5">GHC {RATE}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Meter Fee</p>
                        {checkingMeterFee ? (
                          <Loader2 size={16} className="animate-spin mx-auto mt-1 text-muted-foreground" />
                        ) : meterFeeAlreadyCharged ? (
                          <div className="mt-0.5">
                            <p className="text-xl font-bold text-muted-foreground line-through">GHC {METER_FEE}</p>
                            <p className="text-[10px] text-primary font-medium">Already charged</p>
                          </div>
                        ) : (
                          <p className="text-xl font-bold text-foreground mt-0.5">GHC {METER_FEE}</p>
                        )}
                      </div>
                    </div>
                    <div className="border-t border-primary/20 pt-2 flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        ({Math.round(units)} units × GHC {RATE}){meterFeeAlreadyCharged ? '' : ` + GHC ${METER_FEE} meter fee`}
                      </p>
                      <div className="bg-primary rounded-lg px-4 py-1.5">
                        <p className="text-sm font-bold text-primary-foreground">GHC {Math.round(billAmt)}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <Label className="text-sm font-medium">Recorded By</Label>
                  <Input value={form.recordedBy} onChange={e => set('recordedBy', e.target.value)} placeholder="Staff name" className="mt-1" />
                </div>
                <div>
                  <Label className="text-sm font-medium">Notes</Label>
                  <Textarea value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional remarks..." className="mt-1 resize-none" rows={2} />
                </div>
              </>
            )}

            <div className="flex gap-3 pt-1">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
              {!isDisconnected && (
                <Button type="submit" disabled={saving} className="flex-1 bg-primary text-primary-foreground font-bold">
                  {saving ? 'Saving...' : 'Save & Generate Bill'}
                </Button>
              )}
            </div>
          </form>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Bill Sheet */}
      <BillSheet open={billSheetOpen} onClose={() => setBillSheetOpen(false)} data={billSheet} />

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={o => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Reading?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the reading for <strong>{deleteTarget?.customerName}</strong> — <strong>GHC {(deleteTarget?.amountDue ?? 0).toFixed(2)}</strong> bill for {formatMonth(deleteTarget?.readingMonth)}. This cannot be undone.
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
