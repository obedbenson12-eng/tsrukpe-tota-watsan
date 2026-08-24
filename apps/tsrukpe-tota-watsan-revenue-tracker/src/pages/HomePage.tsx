import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStats, getAlerts, checkDisconnect, sendHolidayGreetings, GetStatsOutputType, GetAlertsOutputType } from 'zitejs/api';
import {
  Wallet, CheckCircle, Clock, TrendingUp, ArrowRight, RefreshCw, WifiOff,
  AlertTriangle, X, Bell, ChevronDown, ChevronUp, Gift, Loader2,
  Users, Droplets, FileText, CreditCard, BarChart3, Zap
} from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@project/components/ui/skeleton';

const fmt = (n: number) => n.toLocaleString('en-GH', { minimumFractionDigits: 2 });

export default function HomePage() {
  const [stats, setStats] = useState<GetStatsOutputType | null>(null);
  const [alerts, setAlerts] = useState<GetAlertsOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [alertsLoading, setAlertsLoading] = useState(true);

  const [newlyDisconnected, setNewlyDisconnected] = useState<string[]>([]);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [showAllDisconnected, setShowAllDisconnected] = useState(false);
  const [showAllWarnings, setShowAllWarnings] = useState(false);

  const load = () => {
    setLoading(true);
    setAlertsLoading(true);
    Promise.all([
      getStats({}).then(setStats),
      getAlerts({}).then(setAlerts),
    ]).finally(() => { setLoading(false); setAlertsLoading(false); });

    const lastCheck = sessionStorage.getItem('lastDisconnectCheck');
    const now = Date.now();
    if (lastCheck && now - Number(lastCheck) < 60000) return;
    sessionStorage.setItem('lastDisconnectCheck', String(now));
    checkDisconnect({}).then(res => {
      if (res.disconnected > 0) {
        setNewlyDisconnected(res.disconnectedNames);
        setBannerDismissed(false);
        getAlerts({}).then(setAlerts);
      }
    }).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const PREVIEW_COUNT = 3;
  const hasAlerts = alerts && (alerts.disconnectedCount > 0 || alerts.overdueWarnings.length > 0);

  return (
    <div className="min-h-screen bg-muted/40">

      {/* Auto-disconnect banner */}
      {newlyDisconnected.length > 0 && !bannerDismissed && (
        <div className="bg-destructive text-destructive-foreground px-4 py-3 shadow-md">
          <div className="container mx-auto max-w-5xl flex items-start gap-3">
            <WifiOff size={18} className="flex-shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <span className="font-bold">
                {newlyDisconnected.length} customer{newlyDisconnected.length > 1 ? 's' : ''} auto-disconnected
              </span>{' '}
              due to 30+ day overdue bills:{' '}
              <span className="font-semibold">{newlyDisconnected.join(', ')}</span>.
              {' '}Visit the{' '}
              <Link to="/billing" className="underline font-bold hover:opacity-80">Billing page</Link> to review.
            </div>
            <button onClick={() => setBannerDismissed(true)} className="flex-shrink-0 opacity-80 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary via-primary to-primary/85 text-primary-foreground">
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(circle at 25% 25%, white 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
        <div className="container mx-auto px-4 py-12 md:py-16 max-w-5xl relative">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="flex-1 text-center md:text-left">
              <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm text-xs font-semibold px-3 py-1.5 rounded-full mb-4">
                <Droplets size={13} /> Water & Sanitation Management
              </div>
              <h1 className="text-3xl md:text-4xl font-bold mb-3 leading-tight">
                Tsrukpe-Tota WATSAN
              </h1>
              <p className="text-primary-foreground/75 text-base mb-6 max-w-md">
                Community Water & Sanitation Revenue Collection Portal — manage billing, payments, and customer records all in one place.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start">
                <Link to="/pay" className="bg-card text-primary font-bold px-7 py-3 rounded-xl hover:bg-card/90 transition flex items-center justify-center gap-2 shadow-lg">
                  <CreditCard size={17} /> Collect Payment
                </Link>
                <Link to="/billing" className="border-2 border-primary-foreground/30 text-primary-foreground font-bold px-7 py-3 rounded-xl hover:bg-primary-foreground/10 transition flex items-center justify-center gap-2">
                  <FileText size={17} /> Record Bill
                </Link>
              </div>
            </div>
            <div className="flex-shrink-0">
              <img
                src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
                alt="WATSAN Logo"
                className="h-28 w-28 md:h-36 md:w-36 rounded-2xl object-cover border-4 border-primary-foreground/20 shadow-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Stats Grid */}
      <section className="container mx-auto px-4 -mt-6 relative z-10 max-w-5xl">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard icon={Wallet} label="Total Revenue" value={stats ? `₵${fmt(stats.totalRevenue)}` : null} loading={loading} accent="bg-emerald-600" />
          <StatCard icon={TrendingUp} label="This Month" value={stats ? `₵${fmt(stats.monthlyRevenue)}` : null} loading={loading} accent="bg-blue-600" />
          <StatCard icon={Users} label="Customers" value={stats ? String(stats.totalCustomers) : null} loading={loading} accent="bg-violet-600" sub={stats ? `${stats.activeCustomers} active` : undefined} />
          <StatCard icon={FileText} label="Unpaid Bills" value={stats ? String(stats.unpaidBills) : null} loading={loading} accent="bg-amber-600" />
        </div>
      </section>

      {/* Quick Actions */}
      <section className="container mx-auto px-4 pt-8 pb-2 max-w-5xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Zap size={16} className="text-primary" /> Quick Actions
          </h3>
          <button onClick={load} disabled={loading} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-border transition-colors" title="Refresh">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <QuickAction to="/pay" icon={CreditCard} label="Collect Payment" desc="Record a payment" color="text-emerald-600 bg-emerald-50" />
          <QuickAction to="/billing" icon={FileText} label="Record Bill" desc="Enter water reading" color="text-blue-600 bg-blue-50" />
          <QuickAction to="/customers" icon={Users} label="Customers" desc="View all customers" color="text-violet-600 bg-violet-50" />
          <QuickAction to="/records" icon={BarChart3} label="Records" desc="Payment history" color="text-amber-600 bg-amber-50" />
        </div>
      </section>

      {/* Revenue Summary Row */}
      <section className="container mx-auto px-4 pt-6 pb-2 max-w-5xl">
        <h3 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
          <BarChart3 size={16} className="text-primary" /> Revenue Summary
        </h3>
        <div className="grid md:grid-cols-3 gap-3">
          <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                <CheckCircle size={20} className="text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Confirmed</p>
                {loading ? <Skeleton className="h-6 w-12 mt-0.5" /> : (
                  <p className="text-xl font-bold text-foreground">{stats?.confirmedPayments ?? 0}</p>
                )}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">payments verified & settled</p>
          </div>

          <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                <Clock size={20} className="text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pending</p>
                {loading ? <Skeleton className="h-6 w-12 mt-0.5" /> : (
                  <p className="text-xl font-bold text-foreground">{stats?.pendingPayments ?? 0}</p>
                )}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">awaiting verification</p>
          </div>

          <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <Wallet size={20} className="text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Billed</p>
                {loading ? <Skeleton className="h-6 w-16 mt-0.5" /> : (
                  <p className="text-xl font-bold text-foreground">₵{fmt(stats?.totalBilled ?? 0)}</p>
                )}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">all water bills generated</p>
          </div>
        </div>
      </section>

      {/* Staff Alerts */}
      <section className="container mx-auto px-4 pt-6 pb-2 max-w-5xl">
        <div className="flex items-center gap-2 mb-4">
          <Bell size={16} className="text-primary" />
          <h3 className="text-base font-bold text-foreground">Staff Alerts</h3>
          {hasAlerts && (
            <span className="bg-destructive text-destructive-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
              Action Required
            </span>
          )}
        </div>

        {alertsLoading ? (
          <div className="grid md:grid-cols-2 gap-4">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {/* Disconnected */}
            <AlertCard
              icon={WifiOff}
              title="Disconnected Customers"
              count={alerts?.disconnectedCount ?? 0}
              subtitle="customers disconnected"
              emptyMsg="All customers are connected. No action needed."
              color="destructive"
              linkTo="/billing"
              linkLabel="View Billing"
              items={alerts?.disconnectedWithAmounts}
              showAll={showAllDisconnected}
              onToggle={() => setShowAllDisconnected(v => !v)}
              previewCount={PREVIEW_COUNT}
              renderItem={(c: any) => (
                <div key={c.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-destructive truncate">
                    <WifiOff size={10} className="flex-shrink-0" /> {c.name}
                  </span>
                  {c.amountOwed > 0 && (
                    <span className="font-semibold text-destructive font-mono ml-2 flex-shrink-0">
                      ₵{c.amountOwed.toFixed(2)}
                    </span>
                  )}
                </div>
              )}
            />

            {/* Overdue warnings */}
            <AlertCard
              icon={AlertTriangle}
              title="Approaching Disconnection"
              count={alerts?.overdueWarnings.length ?? 0}
              subtitle="customers 20–29 days overdue"
              emptyMsg="No customers are close to the disconnection deadline."
              color="amber"
              linkTo="/owing"
              linkLabel="View Owing"
              items={alerts?.overdueWarnings}
              showAll={showAllWarnings}
              onToggle={() => setShowAllWarnings(v => !v)}
              previewCount={PREVIEW_COUNT}
              renderItem={(w: any) => (
                <div key={w.customerName} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-amber-700 truncate">
                    <AlertTriangle size={10} className="flex-shrink-0" /> {w.customerName}
                  </span>
                  <span className="text-muted-foreground font-mono flex-shrink-0 ml-2">
                    Day {w.daysOverdue} · ₵{w.amountOwed.toFixed(2)}
                  </span>
                </div>
              )}
            />
          </div>
        )}
      </section>

      {/* Holiday Greetings */}
      <HolidayGreetings />

    </div>
  );
}

/* ── Sub-components ── */

function StatCard({ icon: Icon, label, value, loading, accent, sub }: {
  icon: any; label: string; value: string | null; loading: boolean; accent: string; sub?: string;
}) {
  return (
    <div className="bg-card rounded-2xl shadow-sm border border-border p-4 md:p-5">
      <div className={`${accent} w-9 h-9 rounded-xl flex items-center justify-center mb-3`}>
        <Icon size={17} className="text-white" />
      </div>
      {loading || !value ? (
        <Skeleton className="h-7 w-24 mb-1" />
      ) : (
        <p className="text-lg md:text-xl font-bold text-foreground truncate">{value}</p>
      )}
      <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
      {sub && !loading && <p className="text-[10px] text-muted-foreground/70 mt-0.5">{sub}</p>}
    </div>
  );
}

function QuickAction({ to, icon: Icon, label, desc, color }: {
  to: string; icon: any; label: string; desc: string; color: string;
}) {
  return (
    <Link to={to} className="bg-card rounded-2xl border border-border shadow-sm p-4 hover:shadow-md hover:border-primary/30 transition-all group">
      <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center mb-3 group-hover:scale-105 transition-transform`}>
        <Icon size={19} />
      </div>
      <p className="text-sm font-bold text-foreground">{label}</p>
      <p className="text-[11px] text-muted-foreground mt-0.5">{desc}</p>
    </Link>
  );
}

function AlertCard({ icon: Icon, title, count, subtitle, emptyMsg, color, linkTo, linkLabel, items, showAll, onToggle, previewCount, renderItem }: {
  icon: any; title: string; count: number; subtitle: string; emptyMsg: string;
  color: string; linkTo: string; linkLabel: string;
  items: any[] | undefined; showAll: boolean; onToggle: () => void; previewCount: number;
  renderItem: (item: any) => React.ReactNode;
}) {
  const isActive = count > 0;
  const colorMap: Record<string, { bg: string; border: string; text: string; link: string }> = {
    destructive: { bg: 'bg-destructive/5', border: 'border-destructive/25 border-l-4 border-l-destructive', text: 'text-destructive', link: 'text-destructive' },
    amber: { bg: 'bg-amber-50', border: 'border-amber-200 border-l-4 border-l-amber-500', text: 'text-amber-600', link: 'text-amber-600' },
  };
  const c = colorMap[color] ?? colorMap.amber;

  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${isActive ? `${c.bg} ${c.border}` : 'bg-card border-border'}`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon size={17} className={isActive ? c.text : 'text-muted-foreground'} />
        <h4 className="font-bold text-foreground text-sm">{title}</h4>
      </div>
      <div className="flex items-end gap-3 mb-3">
        <p className={`text-3xl font-bold ${isActive ? c.text : 'text-muted-foreground'}`}>{count}</p>
        <p className="text-xs text-muted-foreground mb-1">{subtitle}</p>
      </div>

      {isActive && items && items.length > 0 && (
        <div className="space-y-1 mb-3">
          {(showAll ? items : items.slice(0, previewCount)).map(renderItem)}
          {items.length > previewCount && (
            <button onClick={onToggle} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mt-1">
              {showAll ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> +{items.length - previewCount} more</>}
            </button>
          )}
        </div>
      )}

      {!isActive && <p className="text-xs text-muted-foreground mb-3">{emptyMsg}</p>}

      <Link to={linkTo} className={`inline-flex items-center gap-1.5 text-xs font-semibold ${c.link} hover:underline`}>
        {linkLabel} <ArrowRight size={12} />
      </Link>
    </div>
  );
}

function HolidayGreetings() {
  const [sending, setSending] = useState<string | null>(null);

  const handleSend = async (holiday: 'Christmas' | 'Easter') => {
    setSending(holiday);
    try {
      const res = await sendHolidayGreetings({ holiday });
      toast.success(`${holiday} greetings sent! ${res.smsSent} of ${res.totalCustomers} customers received the message.`);
      if (res.smsFailed > 0) toast.error(`${res.smsFailed} message(s) failed to send.`);
    } catch { toast.error('Failed to send holiday greetings.'); }
    finally { setSending(null); }
  };

  return (
    <section className="container mx-auto px-4 py-6 max-w-5xl">
      <div className="flex items-center gap-2 mb-4">
        <Gift size={16} className="text-primary" />
        <h3 className="text-base font-bold text-foreground">Holiday Greetings</h3>
      </div>
      <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
        <p className="text-sm text-muted-foreground mb-4">
          Send festive SMS greetings to all customers with registered phone numbers.
        </p>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => handleSend('Christmas')} disabled={sending !== null}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold px-5 py-2.5 rounded-xl hover:bg-primary/90 transition disabled:opacity-50">
            {sending === 'Christmas' ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
            Send Christmas Greetings
          </button>
          <button onClick={() => handleSend('Easter')} disabled={sending !== null}
            className="inline-flex items-center gap-2 bg-secondary text-secondary-foreground font-semibold px-5 py-2.5 rounded-xl hover:bg-secondary/90 transition disabled:opacity-50">
            {sending === 'Easter' ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
            Send Easter Greetings
          </button>
        </div>
      </div>
    </section>
  );
}
