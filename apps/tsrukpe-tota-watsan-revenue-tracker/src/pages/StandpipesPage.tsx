import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getCustomers, saveStandpipe, saveStandpipeReading, getStandpipeReadings,
  GetCustomersOutputType, GetStandpipeReadingsOutputType,
} from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { Droplet, Gauge, Plus, Search, Pencil, MapPin, Phone, Zap, Wallet, HandCoins, Landmark, Waves, ChevronLeft, ChevronRight } from 'lucide-react';
import StandpipeDialog from '../components/StandpipeDialog';
import StandpipeReadingDialog from '../components/StandpipeReadingDialog';

type Customer = GetCustomersOutputType['customers'][0];
type Reading = GetStandpipeReadingsOutputType['readings'][0];

const money = (n: number) => `GHC ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const monthLabel = (d: string) => d ? new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GH', { month: 'short', year: 'numeric' }) : '—';
const PAGE = 15;

const statusCls: Record<string, string> = {
  Paid: 'bg-primary/10 text-primary', Partial: 'bg-amber-100 text-amber-700', Unpaid: 'bg-destructive/10 text-destructive',
};

export default function StandpipesPage() {
  const navigate = useNavigate();
  const [pipes, setPipes] = useState<Customer[]>([]);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Customer | null | undefined>(undefined);
  const [readingOpen, setReadingOpen] = useState(false);

  const load = useCallback(async () => {
    const [c, r] = await Promise.all([getCustomers({}), getStandpipeReadings({})]);
    setPipes(c.customers.filter(x => x.connectionType === 'Standpipe'));
    setReadings(r.readings);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(0), [search, month]);

  const q = search.toLowerCase();
  const shownReadings = readings.filter(r => (!month || r.readingMonth.slice(0, 7) === month) && (!q || r.customerName.toLowerCase().includes(q) || r.meterNumber.toLowerCase().includes(q)));
  const shownPipes = pipes.filter(p => !q || p.fullName?.toLowerCase().includes(q) || p.meterNumber?.toLowerCase().includes(q) || p.location?.toLowerCase().includes(q));
  const pageRows = shownReadings.slice(page * PAGE, page * PAGE + PAGE);
  const pages = Math.max(1, Math.ceil(shownReadings.length / PAGE));

  const totals = useMemo(() => shownReadings.reduce((s, r) => ({
    units: s.units + r.unitsConsumed, gross: s.gross + r.grossAmount, comm: s.comm + r.sellerCommission,
    due: s.due + r.amountDue, out: s.out + Math.max(0, r.amountDue - r.amountPaid),
  }), { units: 0, gross: 0, comm: 0, due: 0, out: 0 }), [shownReadings]);

  const balanceOf = (name?: string) => readings.filter(r => r.customerName === name).reduce((s, r) => s + Math.max(0, r.amountDue - r.amountPaid), 0);
  const lastOf = (name?: string) => readings.find(r => r.customerName === name);

  return (
    <div className="min-h-screen bg-muted/60 py-6 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 shadow-lg relative overflow-hidden">
          <Waves className="absolute -right-6 -bottom-6 opacity-10" size={160} />
          <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest opacity-80">Community Water Points</p>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1">Standpipe Management</h1>
              <p className="text-sm opacity-85 mt-1 max-w-xl">Vendor-operated standpipes. Billed monthly at GHC 5 per unit with a 20% seller commission. No registration fee, no meter fee, no disconnection countdown.</p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}><Plus size={15} className="mr-1" />Add Standpipe</Button>
              <Button variant="secondary" onClick={() => setReadingOpen(true)} disabled={pipes.length === 0}><Gauge size={15} className="mr-1" />Record Reading</Button>
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi icon={Droplet} label="Active Standpipes" value={`${pipes.filter(p => p.status !== 'Inactive').length} / ${pipes.length}`} sub={`${Math.round(totals.units)} units sold`} />
          <Kpi icon={Waves} label="Water Sold" value={money(totals.gross)} sub={month ? monthLabel(month + '-01') : 'All months'} />
          <Kpi icon={HandCoins} label="Sellers' Commission (20%)" value={money(totals.comm)} tone="text-amber-600" />
          <Kpi icon={Landmark} label="WATSAN Revenue" value={money(totals.due)} sub={`Outstanding ${money(totals.out)}`} tone="text-primary" />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by standpipe, seller, meter or location" className="pl-8 bg-card" />
          </div>
          <Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="bg-card sm:w-48" />
          {month && <Button variant="outline" onClick={() => setMonth('')}>All months</Button>}
        </div>

        <Tabs defaultValue="billing">
          <TabsList className="bg-card border border-border">
            <TabsTrigger value="billing">Monthly Billing</TabsTrigger>
            <TabsTrigger value="list">Standpipe Register ({pipes.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="billing" className="mt-3">
            <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
              {loading ? <div className="p-4 space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-10" />)}</div>
                : shownReadings.length === 0 ? <Empty text="No standpipe bills for this period." action={pipes.length ? () => setReadingOpen(true) : () => setEditing(null)} label={pipes.length ? 'Record Reading' : 'Add Standpipe'} />
                : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Standpipe</TableHead><TableHead>Month</TableHead>
                          <TableHead className="text-right">Readings</TableHead><TableHead className="text-right">Units</TableHead>
                          <TableHead className="text-right">Water Sold</TableHead><TableHead className="text-right">Seller 20%</TableHead>
                          <TableHead className="text-right">Due WATSAN</TableHead><TableHead>Status</TableHead><TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pageRows.map(r => (
                          <TableRow key={r.id}>
                            <TableCell><p className="font-semibold">{r.customerName}</p><p className="text-xs text-muted-foreground">{r.meterNumber || '—'}{r.recordedBy && ` · ${r.recordedBy}`}</p></TableCell>
                            <TableCell className="whitespace-nowrap">{monthLabel(r.readingMonth)}</TableCell>
                            <TableCell className="text-right font-mono text-xs">{Math.round(r.previousReading)} → {Math.round(r.currentReading)}</TableCell>
                            <TableCell className="text-right">{Math.round(r.unitsConsumed)}</TableCell>
                            <TableCell className="text-right">{money(r.grossAmount)}</TableCell>
                            <TableCell className="text-right text-amber-600">− {money(r.sellerCommission)}</TableCell>
                            <TableCell className="text-right font-bold text-primary">{money(r.amountDue)}</TableCell>
                            <TableCell><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusCls[r.billStatus] ?? statusCls.Unpaid}`}>{r.billStatus}</span></TableCell>
                            <TableCell>{r.billStatus !== 'Paid' && <Button size="sm" variant="outline" onClick={() => navigate(`/pay?customer=${encodeURIComponent(r.customerName)}`)}><Wallet size={13} className="mr-1" />Collect</Button>}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              {pages > 1 && (
                <div className="flex items-center justify-between px-4 py-2 border-t border-border text-xs text-muted-foreground">
                  <span>Page {page + 1} of {pages} · {shownReadings.length} bills</span>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft size={14} /></Button>
                    <Button size="icon" variant="ghost" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}><ChevronRight size={14} /></Button>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="list" className="mt-3">
            {loading ? <Skeleton className="h-32 rounded-2xl" /> : shownPipes.length === 0 ? (
              <div className="bg-card rounded-2xl border border-border"><Empty text="No standpipes registered yet." action={() => setEditing(null)} label="Add Standpipe" /></div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {shownPipes.map(p => {
                  const bal = balanceOf(p.fullName); const last = lastOf(p.fullName);
                  return (
                    <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Droplet size={18} /></div>
                          <div><p className="font-bold text-foreground leading-tight">{p.fullName}</p>
                            <span className={`text-[11px] font-medium ${p.status === 'Inactive' ? 'text-muted-foreground' : 'text-primary'}`}>● {p.status ?? 'Active'}</span></div>
                        </div>
                        <Button size="icon" variant="ghost" onClick={() => setEditing(p)} title="Edit"><Pencil size={14} /></Button>
                      </div>
                      <div className="text-xs text-muted-foreground mt-3 space-y-1">
                        <p className="flex items-center gap-1.5"><Zap size={11} />{p.meterNumber || 'No meter number'}</p>
                        <p className="flex items-center gap-1.5"><MapPin size={11} />{p.location || '—'}</p>
                        <p className="flex items-center gap-1.5"><Phone size={11} />{p.phoneNumber || 'No phone — SMS off'}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-border text-xs">
                        <div><p className="text-muted-foreground">Last reading</p><p className="font-semibold">{last ? `${Math.round(last.currentReading)} (${monthLabel(last.readingMonth)})` : '—'}</p></div>
                        <div className="text-right"><p className="text-muted-foreground">Balance</p><p className={`font-bold ${bal > 0 ? 'text-destructive' : 'text-primary'}`}>{money(bal)}</p></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <StandpipeDialog standpipe={editing} onClose={() => setEditing(undefined)} onSaved={load} save={saveStandpipe} />
      <StandpipeReadingDialog open={readingOpen} onClose={() => setReadingOpen(false)} pipes={pipes.filter(p => p.status !== 'Inactive')} readings={readings} onSaved={load} save={saveStandpipeReading} />
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, tone = 'text-foreground' }: { icon: typeof Droplet; label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground text-xs"><Icon size={14} />{label}</div>
      <p className={`text-xl font-bold mt-1.5 ${tone}`}>{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

function Empty({ text, action, label }: { text: string; action: () => void; label: string }) {
  return (
    <div className="p-10 text-center">
      <Droplet className="mx-auto mb-2 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button size="sm" className="mt-3" onClick={action}>{label}</Button>
    </div>
  );
}
