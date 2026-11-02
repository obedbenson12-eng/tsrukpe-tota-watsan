import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStats, getAlerts, checkDisconnect, sendHolidayGreetings, GetStatsOutputType, GetAlertsOutputType } from 'zitejs/api';
import { Wallet, CheckCircle, Clock, TrendingUp, ArrowRight, RefreshCw, WifiOff, AlertTriangle, X, Bell, ChevronDown, ChevronUp, Gift, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@project/components/ui/skeleton';

export default function HomePage() {
  const [stats, setStats] = useState<GetStatsOutputType | null>(null);
  const [alerts, setAlerts] = useState<GetAlertsOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [alertsLoading, setAlertsLoading] = useState(true);

  // Auto-disconnect banner state
  const [newlyDisconnected, setNewlyDisconnected] = useState<string[]>([]);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [showAllDisconnected, setShowAllDisconnected] = useState(false);
  const [showAllWarnings, setShowAllWarnings] = useState(false);

  const load = () => {
    setLoading(true);
    setAlertsLoading(true);

    // Load stats and alerts in parallel
    Promise.all([
      getStats({}).then(setStats),
      getAlerts({}).then(setAlerts),
    ]).finally(() => {
      setLoading(false);
      setAlertsLoading(false);
    });

    // Background auto-disconnection check — runs silently (debounced to avoid rate limits)
    const lastCheck = sessionStorage.getItem('lastDisconnectCheck');
    const now = Date.now();
    if (lastCheck && now - Number(lastCheck) < 60000) return; // skip if checked within 60s
    sessionStorage.setItem('lastDisconnectCheck', String(now));
    checkDisconnect({}).then(res => {
      if (res.disconnected > 0) {
        setNewlyDisconnected(res.disconnectedNames);
        setBannerDismissed(false);
        // Refresh alerts after auto-disconnect
        getAlerts({}).then(setAlerts);
      }
    }).catch(() => {/* silent */});
  };

  useEffect(() => { load(); }, []);

  const statCards = [
    { label: 'Total Revenue', value: stats ? `GHC ${stats.totalRevenue.toLocaleString('en-GH', { minimumFractionDigits: 2 })}` : null, icon: Wallet, iconBg: 'bg-primary', textColor: 'text-white', bg: 'https://images.fillout.com/650474/6zxgdaf1kb/generated-images/k4JiLWXKSMvfYfiGQnWxRM/img_hlaVgLUWPrNG5YoU.jpg' },
    { label: 'This Month', value: stats ? `GHC ${stats.monthlyRevenue.toLocaleString('en-GH', { minimumFractionDigits: 2 })}` : null, icon: TrendingUp, iconBg: 'bg-primary/80', textColor: 'text-white', bg: 'https://images.fillout.com/650474/6zxgdaf1kb/generated-images/b5BzuPPL2QC5sDtF7w1TX1/img_sc9uJD4WufPeiUfX.jpg' },
    { label: 'Confirmed', value: stats ? String(stats.confirmedPayments) : null, icon: CheckCircle, iconBg: 'bg-green-600', textColor: 'text-green-300', bg: 'https://images.fillout.com/650474/6zxgdaf1kb/generated-images/4yCNYS7g5uiisy59aPQi7e/img_hYLeiTjNSOihnlgN.jpg' },
    { label: 'Pending', value: stats ? String(stats.pendingPayments) : null, icon: Clock, iconBg: 'bg-amber-500', textColor: 'text-amber-300', bg: 'https://images.fillout.com/650474/6zxgdaf1kb/generated-images/4RZSsHMNsMLwAKJ2Q5Sq5C/img_sMA0LyUDms6t0dyF.jpg' },
  ];

  const hasAlerts = alerts && (alerts.disconnectedCount > 0 || alerts.overdueWarnings.length > 0);
  const PREVIEW_COUNT = 3;

  return (
    <div
      className="min-h-screen bg-muted bg-cover bg-center bg-no-repeat md:bg-fixed"
      style={{ backgroundImage: "url('https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/i9r381kBFbBCGguxs8Pkwx/pasted-image-1793491604993-disdjghq.png')" }}
    >

      {/* ── Auto-disconnect banner ── */}
      {newlyDisconnected.length > 0 && !bannerDismissed && (
        <div className="bg-destructive text-destructive-foreground px-4 py-3 shadow-md">
          <div className="container mx-auto max-w-3xl flex items-start gap-3">
            <WifiOff size={18} className="flex-shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <span className="font-bold">
                {newlyDisconnected.length} customer{newlyDisconnected.length > 1 ? 's' : ''} auto-disconnected
              </span>{' '}
              due to 30+ day overdue bills:{' '}
              <span className="font-semibold">{newlyDisconnected.join(', ')}</span>.
              {' '}Visit the{' '}
              <Link to="/billing" className="underline font-bold hover:opacity-80">Billing page</Link>
              {' '}to review.
            </div>
            <button onClick={() => setBannerDismissed(true)} className="flex-shrink-0 opacity-80 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="bg-primary text-primary-foreground py-14 px-4">
        <div className="container mx-auto text-center max-w-3xl">
          <div className="flex justify-center mb-4">
            <img
              src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
              alt="WATSAN Logo"
              className="h-20 w-20 rounded-full object-cover border-4 border-primary-foreground/30 shadow-lg"
            />
          </div>
          <h2 className="text-3xl md:text-4xl font-bold mb-2">Tsrukpe-Tota WATSAN</h2>
          <p className="text-primary-foreground/80 text-base mb-8">
            Community Water & Sanitation — Revenue Collection Portal
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/pay" className="bg-card text-primary font-bold px-8 py-3 rounded-xl hover:bg-card/90 transition flex items-center justify-center gap-2 shadow">
              Collect Revenue <ArrowRight size={18} />
            </Link>
            <Link to="/records" className="border-2 border-primary-foreground/40 text-primary-foreground font-bold px-8 py-3 rounded-xl hover:bg-primary-foreground/10 transition">
              View Payment Records
            </Link>
          </div>
        </div>
      </section>

      {/* Revenue Stats */}
      <section className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-foreground">Revenue Overview</h3>
          <button onClick={load} disabled={loading} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-border transition-colors" title="Refresh">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="relative overflow-hidden rounded-2xl shadow-md border border-border p-5 bg-cover bg-center"
              style={{ backgroundImage: `linear-gradient(to top, rgba(10,25,60,0.88), rgba(10,25,60,0.45)), url('${card.bg}')` }}
            >
              <div className={`${card.iconBg} w-9 h-9 rounded-lg flex items-center justify-center mb-3 shadow`}>
                <card.icon size={18} className="text-white" />
              </div>
              {loading || !card.value ? (
                <Skeleton className="h-7 w-20 mb-1" />
              ) : (
                <p className={`text-xl font-bold ${card.textColor}`}>{card.value}</p>
              )}
              <p className="text-xs text-white/85 font-medium mt-1">{card.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Staff Alerts Section ── */}
      <section className="container mx-auto px-4 pb-6">
        <div className="flex items-center gap-2 mb-4">
          <Bell size={17} className="text-foreground" />
          <h3 className="text-lg font-bold text-foreground">Staff Alerts</h3>
          {hasAlerts && (
            <span className="bg-destructive text-destructive-foreground text-xs font-bold px-2 py-0.5 rounded-full">
              Action Required
            </span>
          )}
        </div>

        {alertsLoading ? (
          <div className="grid md:grid-cols-2 gap-4">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">

            {/* Card 1 — Disconnected Customers */}
            <div style={{ backgroundImage: `linear-gradient(hsl(var(--card) / 0.86), hsl(var(--card) / 0.9)), url('https://images.fillout.com/650474/6zxgdaf1kb/generated-images/iDivqXbQPfV51WrFGnu3vZ/img_8zmDhyzzBSqJQ16o.jpg')` }} className={`bg-cover bg-center rounded-2xl border p-5 shadow-sm ${
              alerts && alerts.disconnectedCount > 0
                ? 'bg-destructive/5 border-destructive/25 border-l-4 border-l-destructive'
                : 'bg-card border-border'
            }`}>
              <div className="flex items-center gap-2 mb-1">
                <WifiOff size={17} className={alerts && alerts.disconnectedCount > 0 ? 'text-destructive' : 'text-muted-foreground'} />
                <h4 className="font-bold text-foreground text-sm">Disconnected Customers</h4>
              </div>

              <div className="flex items-end gap-3 mb-3">
                <p className={`text-3xl font-bold ${alerts && alerts.disconnectedCount > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                  {alerts?.disconnectedCount ?? 0}
                </p>
                <div className="text-xs text-muted-foreground mb-1">
                  <p>customers disconnected</p>
                </div>
              </div>

              {alerts && alerts.disconnectedCount > 0 && (
                <div className="space-y-1 mb-3">
                  {(showAllDisconnected
                    ? alerts.disconnectedWithAmounts
                    : alerts.disconnectedWithAmounts.slice(0, PREVIEW_COUNT)
                  ).map((c) => (
                    <div key={c.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-destructive">
                        <WifiOff size={10} className="flex-shrink-0" /> {c.name}
                      </span>
                      {c.amountOwed > 0 && (
                        <span className="font-semibold text-destructive font-mono ml-2">
                          GHC {c.amountOwed.toFixed(2)}
                        </span>
                      )}
                    </div>
                  ))}
                  {alerts.disconnectedWithAmounts.length > PREVIEW_COUNT && (
                    <button
                      onClick={() => setShowAllDisconnected(v => !v)}
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mt-1"
                    >
                      {showAllDisconnected ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> +{alerts.disconnectedWithAmounts.length - PREVIEW_COUNT} more</>}
                    </button>
                  )}
                </div>
              )}

              {alerts && alerts.disconnectedCount === 0 && (
                <p className="text-xs text-muted-foreground mb-3">All customers are connected. No action needed.</p>
              )}

              <Link to="/billing" className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive hover:underline">
                View Billing <ArrowRight size={12} />
              </Link>
            </div>

            {/* Card 2 — Overdue Warnings */}
            <div style={{ backgroundImage: `linear-gradient(hsl(var(--card) / 0.86), hsl(var(--card) / 0.9)), url('https://images.fillout.com/650474/6zxgdaf1kb/generated-images/sLo48Xwr25Nxt3wg1QtQjk/img_E3grLsLDje6Ad6NA.jpg')` }} className={`bg-cover bg-center rounded-2xl border p-5 shadow-sm ${
              alerts && alerts.overdueWarnings.length > 0
                ? 'bg-amber-50 border-amber-200 border-l-4 border-l-amber-500'
                : 'bg-card border-border'
            }`}>
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle size={17} className={alerts && alerts.overdueWarnings.length > 0 ? 'text-amber-600' : 'text-muted-foreground'} />
                <h4 className="font-bold text-foreground text-sm">Approaching Disconnection</h4>
              </div>

              <div className="flex items-end gap-3 mb-3">
                <p className={`text-3xl font-bold ${alerts && alerts.overdueWarnings.length > 0 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                  {alerts?.overdueWarnings.length ?? 0}
                </p>
                <div className="text-xs text-muted-foreground mb-1">
                  <p>customers 20–29 days overdue</p>
                  <p className="text-amber-600 font-semibold">Will be disconnected within days</p>
                </div>
              </div>

              {alerts && alerts.overdueWarnings.length > 0 && (
                <div className="space-y-1 mb-3">
                  {(showAllWarnings
                    ? alerts.overdueWarnings
                    : alerts.overdueWarnings.slice(0, PREVIEW_COUNT)
                  ).map((w) => (
                    <div key={w.customerName} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-amber-700">
                        <AlertTriangle size={10} className="flex-shrink-0" /> {w.customerName}
                      </span>
                      <span className="text-muted-foreground font-mono">
                        Day {w.daysOverdue} · GHC {w.amountOwed.toFixed(2)}
                      </span>
                    </div>
                  ))}
                  {alerts.overdueWarnings.length > PREVIEW_COUNT && (
                    <button
                      onClick={() => setShowAllWarnings(v => !v)}
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mt-1"
                    >
                      {showAllWarnings ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> +{alerts.overdueWarnings.length - PREVIEW_COUNT} more</>}
                    </button>
                  )}
                </div>
              )}

              {alerts && alerts.overdueWarnings.length === 0 && (
                <p className="text-xs text-muted-foreground mb-3">No customers are close to the disconnection deadline.</p>
              )}

              <Link to="/customers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 hover:underline">
                View Customers <ArrowRight size={12} />
              </Link>
            </div>

          </div>
        )}


      </section>

      {/* ── Holiday Greetings Section ── */}
      <HolidayGreetings />

    </div>
  );
}

function HolidayGreetings() {
  const [sending, setSending] = useState<string | null>(null);

  const handleSend = async (holiday: 'Christmas' | 'Easter' | 'New Month') => {
    setSending(holiday);
    try {
      const res = await sendHolidayGreetings({ holiday });
      toast.success(
        `${holiday} greetings sent! ${res.smsSent} of ${res.totalCustomers} customers received the message.`
      );
      if (res.smsFailed > 0) {
        toast.error(`${res.smsFailed} message(s) failed to send.`);
      }
    } catch {
      toast.error('Failed to send holiday greetings.');
    } finally {
      setSending(null);
    }
  };

  return (
    <section className="container mx-auto px-4 pb-8">
      <div className="flex items-center gap-2 mb-4">
        <Gift size={17} className="text-foreground" />
        <h3 className="text-lg font-bold text-foreground">Holiday Greetings</h3>
      </div>
      <div style={{ backgroundImage: `linear-gradient(hsl(var(--card) / 0.86), hsl(var(--card) / 0.9)), url('https://images.fillout.com/650474/6zxgdaf1kb/generated-images/sEoH4qe4YsQXuuBvUqC6nv/img_eGNLLGtdJ_RnnDuP.jpg')` }} className="bg-card bg-cover bg-center rounded-2xl border border-border shadow-sm p-5">
        <p className="text-sm text-muted-foreground mb-4">
          Send festive SMS greetings to all customers with registered phone numbers.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => handleSend('Christmas')}
            disabled={sending !== null}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold px-5 py-2.5 rounded-xl hover:bg-primary/90 transition disabled:opacity-50"
          >
            {sending === 'Christmas' ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
            Send Christmas Greetings
          </button>
          <button
            onClick={() => handleSend('Easter')}
            disabled={sending !== null}
            className="inline-flex items-center gap-2 bg-secondary text-secondary-foreground font-semibold px-5 py-2.5 rounded-xl hover:bg-secondary/90 transition disabled:opacity-50"
          >
            {sending === 'Easter' ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
            Send Easter Greetings
          </button>
          <button
            onClick={() => handleSend('New Month')}
            disabled={sending !== null}
            className="inline-flex items-center gap-2 bg-accent text-accent-foreground border border-border font-semibold px-5 py-2.5 rounded-xl hover:bg-accent/80 transition disabled:opacity-50"
          >
            {sending === 'New Month' ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
            Send New Month Greetings
          </button>
        </div>
      </div>
    </section>
  );
}
