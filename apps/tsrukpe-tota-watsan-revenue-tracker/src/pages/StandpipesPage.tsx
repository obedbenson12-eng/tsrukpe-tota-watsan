import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getCustomers, saveStandpipe, saveStandpipeReading, getStandpipeReadings,
  GetCustomersOutputType, GetStandpipeReadingsOutputType,
} from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Droplet, Gauge, Plus, Search, Pencil, MapPin, Phone, Zap } from 'lucide-react';
import StandpipeDialog from '../components/StandpipeDialog';
import StandpipeReadingDialog from '../components/StandpipeReadingDialog';

type Customer = GetCustomersOutputType['customers'][0];
type Reading = GetStandpipeReadingsOutputType['readings'][0];

const money = (n: number) => `GHC ${n.toFixed(2)}`;

export default function StandpipesPage() {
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
  const shownPipes = pipes.filter(p => !q || p.fullName?.toLowerCase().includes(q) || p.meterNumber?.toLowerCase().includes(q) || p.location?.toLowerCase().includes(q));
  const shownReadings = readings.filter(r => (!month || r.readingMonth.slice(0, 7) === month) && (!q || r.customerName.toLowerCase().includes(q) || r.meterNumber.toLowerCase().includes(q)));
  const totals = useMemo(() => shownReadings.reduce((s, r) => ({
    gross: s.gross + r.grossAmount, comm: s.comm + r.sellerCommission, due: s.due + r.amountDue,
  }), { gross: 0, comm: 0, due: 0 }), [shownReadings]);

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2"><Droplet className="text-primary" /> Standpipes</h2>
            <p className="text-sm text-muted-foreground">No registration fee · Sellers keep 20% of water sold each month</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}><Plus size={14} className="mr-1" />Add Standpipe</Button>
            <Button size="sm" onClick={() => setReadingOpen(true)} disabled={pipes.length === 0}><Gauge size={14} className="mr-1" />Record Reading</Button>
          </div>
        </div>

        <div className="relative mb-4">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search standpipe, meter or location..." className="pl-8 bg-card" />
        </div>

        <Tabs defaultValue="billing">
          <TabsList className="grid grid-cols-2 w-full mb-4">
            <TabsTrigger value="billing">Standpipe Billing</TabsTrigger>
            <TabsTrigger value="list">Standpipes ({pipes.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="billing">
            <div className="flex items-center gap-2 mb-3">
              <Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="bg-card max-w-[200px]" />
              {month && <Button variant="ghost" size="sm" onClick={() => setMonth('')}>All months</Button>}
            </div>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <Stat label="Water Sold" value={money(totals.gross)} />
              <Stat label="Sellers' 20%" value={money(totals.comm)} tone="text-amber-600" />
              <Stat label="WATSAN Revenue" value={money(totals.due)} tone="text-primary" />
            </div>
            {loading ? <Skeleton className="h-32 rounded-2xl" /> : shownReadings.length === 0 ? (
              <Empty text="No standpipe bills for this period" />
            ) : (
              <div className="space-y-3">
                {shownReadings.map(r => (
                  <div key={r.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                    <div className="flex justify-between gap-2 flex-wrap">
                      <div>
                        <p className="font-bold text-foreground">{r.customerName}</p>
                        <p className="text-xs text-muted-foreground">{r.meterNumber && `Meter ${r.meterNumber} · `}{r.readingMonth.slice(0, 7)}{r.recordedBy && ` · By ${r.recordedBy}`}</p>
                      </div>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full h-fit ${r.billStatus === 'Paid' ? 'bg-primary/10 text-primary' : r.billStatus === 'Partial' ? 'bg-amber-100 text-amber-700' : 'bg-destructive/10 text-destructive'}`}>{r.billStatus}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 text-center">
                      <Cell label="Units" value={Math.round(r.unitsConsumed).toString()} sub={`${Math.round(r.previousReading)} → ${Math.round(r.currentReading)}`} />
                      <Cell label="Water Sold" value={money(r.grossAmount)} />
                      <Cell label="Seller 20%" value={`− ${money(r.sellerCommission)}`} />
                      <Cell label="Amount Due" value={money(r.amountDue)} strong />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="list">
            {loading ? <Skeleton className="h-32 rounded-2xl" /> : shownPipes.length === 0 ? (
              <Empty text="No standpipes yet — add your first one" />
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {shownPipes.map(p => (
                  <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                    <div className="flex justify-between">
                      <p className="font-bold text-foreground">{p.fullName}</p>
                      <button onClick={() => setEditing(p)} className="text-muted-foreground hover:text-primary" title="Edit"><Pencil size={14} /></button>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                      {p.meterNumber && <p className="flex items-center gap-1"><Zap size={10} />{p.meterNumber}</p>}
                      {p.location && <p className="flex items-center gap-1"><MapPin size={10} />{p.location}</p>}
                      {p.phoneNumber && <p className="flex items-center gap-1"><Phone size={10} />{p.phoneNumber}</p>}
                    </div>
                    <span className="inline-block mt-2 text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary">{p.status ?? 'Active'}</span>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <StandpipeDialog standpipe={editing} onClose={() => setEditing(undefined)} onSaved={load} save={saveStandpipe} />
      <StandpipeReadingDialog open={readingOpen} onClose={() => setReadingOpen(false)} pipes={pipes} readings={readings} onSaved={load} save={saveStandpipeReading} />
    </div>
  );
}

function Stat({ label, value, tone = 'text-foreground' }: { label: string; value: string; tone?: string }) {
  return <div className="bg-card rounded-xl border border-border p-3 text-center shadow-sm"><p className={`text-base font-bold ${tone}`}>{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>;
}
function Cell({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return <div className={`rounded-lg p-2 ${strong ? 'bg-primary/10' : 'bg-muted'}`}><p className={`text-sm font-bold ${strong ? 'text-primary' : 'text-foreground'}`}>{value}</p><p className="text-[11px] text-muted-foreground">{label}</p>{sub && <p className="text-[10px] text-muted-foreground font-mono">{sub}</p>}</div>;
}
function Empty({ text }: { text: string }) {
  return <div className="bg-card rounded-2xl border border-border p-10 text-center text-sm text-muted-foreground"><Droplet className="mx-auto mb-2 text-muted-foreground" />{text}</div>;
}
