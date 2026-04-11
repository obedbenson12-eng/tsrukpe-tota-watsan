import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStats, GetStatsOutputType } from 'zite-endpoints-sdk';
import { Wallet, CheckCircle, Clock, TrendingUp, ArrowRight, Droplets, RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function HomePage() {
  const [stats, setStats] = useState<GetStatsOutputType | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getStats({}).then(setStats).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const statCards = [
    { label: 'Total Revenue', value: stats ? `GHC ${stats.totalRevenue.toLocaleString('en-GH', { minimumFractionDigits: 2 })}` : null, icon: Wallet, iconBg: 'bg-primary', textColor: 'text-foreground' },
    { label: 'This Month', value: stats ? `GHC ${stats.monthlyRevenue.toLocaleString('en-GH', { minimumFractionDigits: 2 })}` : null, icon: TrendingUp, iconBg: 'bg-primary/80', textColor: 'text-foreground' },
    { label: 'Confirmed', value: stats ? String(stats.confirmedPayments) : null, icon: CheckCircle, iconBg: 'bg-green-600', textColor: 'text-green-700' },
    { label: 'Pending', value: stats ? String(stats.pendingPayments) : null, icon: Clock, iconBg: 'bg-amber-500', textColor: 'text-amber-700' },
  ];

  return (
    <div className="min-h-screen bg-muted">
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

      {/* Stats */}
      <section className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-foreground">Revenue Overview</h3>
          <button onClick={load} disabled={loading} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-border transition-colors" title="Refresh stats">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {statCards.map((card) => (
            <div key={card.label} className="bg-card rounded-2xl shadow-sm border border-border p-5">
              <div className={`${card.iconBg} w-9 h-9 rounded-lg flex items-center justify-center mb-3`}>
                <card.icon size={18} className="text-white" />
              </div>
              {loading || !card.value ? (
                <Skeleton className="h-7 w-20 mb-1" />
              ) : (
                <p className={`text-xl font-bold ${card.textColor}`}>{card.value}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">{card.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Action Cards */}
      <section className="container mx-auto px-4 pb-10">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-card rounded-2xl shadow-sm border border-border p-6 border-l-4 border-l-primary">
            <div className="flex items-center gap-2 mb-2">
              <Wallet size={20} className="text-primary" />
              <h4 className="text-base font-bold text-foreground">Record a Payment</h4>
            </div>
            <p className="text-muted-foreground mb-4 text-sm">
              Collect monthly water bills, connection fees, or sanitation levies and generate receipts instantly.
            </p>
            <Link to="/pay" className="inline-flex items-center gap-2 text-primary font-semibold hover:underline text-sm">
              Go to payment form <ArrowRight size={15} />
            </Link>
          </div>
          <div className="bg-card rounded-2xl shadow-sm border border-border p-6 border-l-4 border-l-green-500">
            <div className="flex items-center gap-2 mb-2">
              <Droplets size={20} className="text-green-600" />
              <h4 className="text-base font-bold text-foreground">Live Payment Records</h4>
            </div>
            <p className="text-muted-foreground mb-4 text-sm">
              All payments appear here in real time. Anyone with this link sees updates instantly across all devices.
            </p>
            <Link to="/records" className="inline-flex items-center gap-2 text-green-600 font-semibold hover:underline text-sm">
              View records <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
