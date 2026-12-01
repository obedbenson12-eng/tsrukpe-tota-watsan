import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getCustomers, saveStandpipe, saveStandpipeReading, getStandpipeReadings,
  GetCustomersOutputType, GetStandpipeReadingsOutputType,
} from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Droplet, Gauge, Plus, Search, Pencil, MapPin, Phone, Zap, Hash, Wallet } from 'lucide-react';
import StandpipeDialog from '../components/StandpipeDialog';
import StandpipeReadingDialog from '../components/StandpipeReadingDialog';

type Customer = GetCustomersOutputType['customers'][0];
type Reading = GetStandpipeReadingsOutputType['readings'][0];

const money = (n: number) => `GHC ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const monthLabel = (d: string) => d ? new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GH', { month: 'long', year: 'numeric' }) : '—';
const billCls: Record<string, string> = {
  Paid: 'bg-primary/10 text-primary', Partial: 'bg-amber-100 text-amber-700', Unpaid: 'bg-destructive/10 text-destructive',
};
const BG = { backgroundImage: "linear-gradient(rgba(241,245,252,0.85), rgba(241,245,252,0.9)), url('https://images.fillout.com/650474/6zxgdaf1kb/generated-images/dSNphYVcjtsYnsa9cC6QNN/img_NO6Aqm586eux5v75.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' } as const;

export default function StandpipesPage() {
  const navigate = useNavigate();
  const [pipes, setPipes] = useState<Customer[]>([]);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [editing, setEditing] = useState<Customer | null | undefined>(undefined);
  const [readingOpen, setReadingOpen] = useState(false);

  const load = useCallback(async () => {
    const [c, r] = await Promise.all([getCustomers({}), getStandpipeReadings({})]);
    setPipes(c.customers.filter(x => x.connectionType === 'Standpipe'));
    setReadings(r.readings);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const q = search.toLowerCase();
  const shownPipes = pipes.filter(p => !q || [p.fullName, p.meterNumber, p.location, p.phoneNumber, p.areaCode].some(v => v?.toLowerCase().includes(q)));
  const shownBills = readings.filter(r => (!month || r.readingMonth.slice(0, 7) === month) && (!q || r.customerName.toLowerCase().includes(q) || r.meterNumber.toLowerCase().includes(q)));
  const totals = useMemo(() => shownBills.reduce((s, r) => ({ gross: s.gross + r.grossAmount, comm: s.comm + r.sellerCommission, due: s.due + r.amountDue }), { gross: 0, comm: 0, due: 0 }), [shownBills]);
  const active = pipes.filter(p => p.status !== 'Inactive').length;
  const balanceOf = (name?: string) => readings.filter(r => r.customerName === name).reduce((s, r) => s + Math.max(0, r.amountDue - r.amountPaid), 0);

  return (
    <div className="min-h-screen bg-muted py-8 px-4" style={BG}>
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Standpipes</h2>
            <p className="text-muted-foreground text-sm mt-0.5">{pipes.length} registered · {active} active · seller keeps 20%</p>
          </div>
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" onClick={() => setReadingOpen(true)} disabled={active === 0} className="flex items-center gap-1.5 text-xs px-3 h-8">
              <Gauge size={13} /> Reading
            </Button>
            <Button size="sm" onClick={() => setEditing(null)} className="bg-primary text-primary-foreground font-semibold flex items-center gap-1.5 text-xs px-3 h-8">
              <Plus size={13} /> Add
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-5">
          {[
            { label: 'Standpipes', value: String(pipes.length), cls: 'text-foreground' },
            { label: 'Water Sold', value: totals.gross.toFixed(0), cls: 'text-foreground' },
            { label: "Sellers' 20%", value: totals.comm.toFixed(0), cls: 'text-amber-600' },
            { label: 'WATSAN Due', value: totals.due.toFixed(0), cls: 'text-primary' },
          ].map(s => (
            <div key={s.label} className="bg-card rounded-xl border border-border px-2 py-3 text-center shadow-sm">
              <p className={`text-xl font-bold ${s.cls}`}>{s.value}</p>
              <p className="text-[10px] leading-tight text-muted-foreground mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="relative mb-4">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, area code, location, meter, or phone..." className="pl-9 bg-card" />
        </div>

        <Tabs defaultValue="list">
          <TabsList className="grid grid-cols-2 w-full mb-4 bg-card border border-border">
            <TabsTrigger value="list">Standpipes</TabsTrigger>
            <TabsTrigger value="bills">Monthly Bills</TabsTrigger>
          </TabsList>

          <TabsContent value="list">
            {loading ? <Loading /> : shownPipes.length === 0 ? (
              <Empty title="No standpipes yet" text="Add your first standpipe — no registration fee" action={() => setEditing(null)} label="Add Standpipe" />
            ) : (
              <div className="space-y-3">
                {shownPipes.map(p => {
                  const bal = balanceOf(p.fullName);
                  return (
                    <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-foreground">{p.fullName}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.status === 'Inactive' ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary'}`}>{p.status ?? 'Active'}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">Standpipe</span>
                            {bal > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/10 text-destructive font-medium">Owes {money(bal)}</span>}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                            {p.location && <span className="flex items-center gap-1"><MapPin size={11} /> {p.location}</span>}
                            {p.phoneNumber && <span className="flex items-center gap-1"><Phone size={11} /> {p.phoneNumber}</span>}
                            {p.meterNumber && <span className="flex items-center gap-1"><Zap size={11} /> Meter: {p.meterNumber}</span>}
                            {p.areaCode && <span className="flex items-center gap-1"><Hash size={11} /> Area: {p.areaCode}</span>}
                            {p.dateRegistered && <span>Registered: {new Date(p.dateRegistered.slice(0, 10) + 'T00:00:00').toLocaleDateString()}</span>}
                          </div>
                          {p.notes && <p className="text-xs text-muted-foreground italic mt-1">{p.notes}</p>}
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                          {bal > 0 && (
                            <button onClick={() => navigate(`/pay?customer=${encodeURIComponent(p.fullName ?? '')}`)} className="p-2 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Collect payment"><Wallet size={15} /></button>
                          )}
                          <button onClick={() => setEditing(p)} className="p-2 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Edit"><Pencil size={15} /></button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="bills">
            <div className="flex gap-2 mb-3">
              <Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="flex-1 bg-card" />
              {month && <Button variant="outline" onClick={() => setMonth('')}>All months</Button>}
            </div>
            {loading ? <Loading /> : shownBills.length === 0 ? (
              <Empty title="No bills for this period" text="Record a standpipe meter reading to create a bill" action={() => setReadingOpen(true)} label="Record Reading" />
            ) : (
              <div className="space-y-3">
                {shownBills.map(r => (
                  <div key={r.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground">{r.customerName}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${billCls[r.billStatus] ?? billCls.Unpaid}`}>{r.billStatus}</span>
                    </div>
                    <div className="flex gap-x-4 mt-1 text-xs text-muted-foreground flex-wrap">
                      {r.meterNumber && <span className="flex items-center gap-1"><Zap size={10} /> {r.meterNumber}</span>}
                      <span>{monthLabel(r.readingMonth)}</span>
                      {r.recordedBy && <span>By: {r.recordedBy}</span>}
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      {[
                        { label: 'Units', value: `${Math.round(r.unitsConsumed)}` },
                        { label: 'Water Sold', value: r.grossAmount.toFixed(2) },
                        { label: 'Seller 20%', value: r.sellerCommission.toFixed(2), amber: true },
                        { label: 'Due (GHC)', value: r.amountDue.toFixed(2), hi: true },
                      ].map(i => (
                        <div key={i.label} className={`rounded-lg p-2 ${i.hi ? 'bg-primary/10' : i.amber ? 'bg-amber-50' : 'bg-muted'}`}>
                          <p className={`text-sm font-bold ${i.hi ? 'text-primary' : i.amber ? 'text-amber-700' : 'text-foreground'}`}>{i.value}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{i.label}</p>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground font-mono mt-2">Reading {Math.round(r.previousReading)} → {Math.round(r.currentReading)}</p>
                  </div>
                ))}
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

function Loading() {
  return <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="h-28 w-full rounded-2xl bg-card animate-pulse" />)}</div>;
}

function Empty({ title, text, action, label }: { title: string; text: string; action: () => void; label: string }) {
  return (
    <div className="bg-card rounded-2xl border border-border p-12 text-center">
      <Droplet size={36} className="text-muted-foreground mx-auto mb-3" />
      <p className="font-semibold text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground mt-1">{text}</p>
      <Button onClick={action} className="mt-4 bg-primary text-primary-foreground">{label}</Button>
    </div>
  );
}
