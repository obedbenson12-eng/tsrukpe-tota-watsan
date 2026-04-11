import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStats, GetStatsOutputType } from 'zite-endpoints-sdk';
import { Wallet, CheckCircle, Clock, TrendingUp, ArrowRight, Droplets } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function HomePage() {
  const [stats, setStats] = useState<GetStatsOutputType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStats({}).then(setStats).finally(() => setLoading(false));
    const interval = setInterval(() => {
      getStats({}).then(setStats);
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const statCards = [
    {
      label: 'Total Revenue Collected',
      value: stats ? `₵${stats.totalRevenue.toLocaleString('en-GH', { minimumFractionDigits: 2 })}` : '—',
      icon: Wallet,
      color: 'bg-[#003580]',
    },
    {
      label: 'This Month',
      value: stats ? `₵${stats.monthlyRevenue.toLocaleString('en-GH', { minimumFractionDigits: 2 })}` : '—',
      icon: TrendingUp,
      color: 'bg-blue-600',
    },
    {
      label: 'Confirmed Payments',
      value: stats ? stats.confirmedPayments.toString() : '—',
      icon: CheckCircle,
      color: 'bg-green-600',
    },
    {
      label: 'Pending Payments',
      value: stats ? stats.pendingPayments.toString() : '—',
      icon: Clock,
      color: 'bg-amber-500',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#003580] to-blue-700 text-white py-16 px-4">
        <div className="container mx-auto text-center max-w-3xl">
          <div className="flex justify-center mb-4">
            <Droplets size={48} className="text-blue-200" />
          </div>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">
            Tsrukpe-Tota Water & Sanitation
          </h2>
          <p className="text-blue-100 text-lg mb-8">
            Community Revenue Collection Portal — Live updates for everyone on this link
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/pay"
              className="bg-white text-[#003580] font-bold px-8 py-3 rounded-lg hover:bg-blue-50 transition flex items-center justify-center gap-2"
            >
              Make a Payment <ArrowRight size={18} />
            </Link>
            <Link
              to="/records"
              className="border-2 border-white text-white font-bold px-8 py-3 rounded-lg hover:bg-white hover:text-[#003580] transition"
            >
              View All Records
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="container mx-auto px-4 py-10">
        <h3 className="text-xl font-bold text-[#003580] mb-5">Revenue Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map((card) => (
            <div key={card.label} className="bg-white rounded-xl shadow p-5 flex flex-col gap-2">
              <div className={`${card.color} w-10 h-10 rounded-lg flex items-center justify-center`}>
                <card.icon size={20} className="text-white" />
              </div>
              {loading ? (
                <Skeleton className="h-7 w-24" />
              ) : (
                <p className="text-2xl font-bold text-gray-900">{card.value}</p>
              )}
              <p className="text-sm text-gray-500">{card.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quick links */}
      <section className="container mx-auto px-4 pb-10">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow p-6 border-l-4 border-[#003580]">
            <h4 className="text-lg font-bold text-[#003580] mb-2">Pay Your Water Bill</h4>
            <p className="text-gray-600 mb-4 text-sm">
              Submit your monthly water bill, connection fee, or sanitation levy payment quickly and easily.
            </p>
            <Link to="/pay" className="inline-flex items-center gap-2 text-[#003580] font-semibold hover:underline">
              Go to payment form <ArrowRight size={16} />
            </Link>
          </div>
          <div className="bg-white rounded-xl shadow p-6 border-l-4 border-green-500">
            <h4 className="text-lg font-bold text-[#003580] mb-2">Payment Records</h4>
            <p className="text-gray-600 mb-4 text-sm">
              View all submitted payments in real time. Any payment made on this link instantly appears here.
            </p>
            <Link to="/records" className="inline-flex items-center gap-2 text-green-600 font-semibold hover:underline">
              View records <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
