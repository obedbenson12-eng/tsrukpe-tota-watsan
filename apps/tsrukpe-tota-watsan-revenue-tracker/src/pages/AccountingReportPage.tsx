import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccountingReport, downloadAccountingReport, GetAccountingReportOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { ArrowLeft, Download, BarChart3, Loader2, CheckCircle, AlertTriangle, Calendar } from 'lucide-react';
import { toast } from 'sonner';

function formatMonthLabel(ym: string): string {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-');
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
}

function RateBadge({ rate }: { rate: number }) {
  const color = rate >= 80
    ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
    : rate >= 50
      ? 'bg-amber-100 text-amber-700 border-amber-200'
      : 'bg-red-100 text-red-700 border-red-200';
  return (
    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border ${color}`}>
      {rate}%
    </span>
  );
}

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export default function AccountingReportPage() {
  const navigate = useNavigate();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [data, setData] = useState<GetAccountingReportOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async (month: string) => {
    setLoading(true);
    try {
      const res = await getAccountingReport({ month });
      setData(res);
      if (res.availableMonths.length > 0) {
        setAvailableMonths(res.availableMonths);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(selectedMonth); }, [selectedMonth, load]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const res = await downloadAccountingReport({ month: selectedMonth });
      window.open(res.url, '_blank');
      toast.success('PDF report generated successfully');
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted py-6 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/billing')} className="p-2 rounded-xl bg-card border border-border hover:bg-muted transition-colors">
              <ArrowLeft size={16} />
            </button>
            <div>
              <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                <BarChart3 size={20} className="text-primary" />
                Accounting Report
              </h2>
              <p className="text-muted-foreground text-xs mt-0.5">Revenue tracking &amp; collection analysis</p>
            </div>
          </div>
          <Button
            onClick={handleDownloadPdf}
            disabled={downloading || loading}
            size="sm"
            className="bg-primary text-primary-foreground font-bold flex items-center gap-1.5 text-xs"
          >
            {downloading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            {downloading ? 'Generating...' : 'Download PDF'}
          </Button>
        </div>

        {/* Month selector */}
        <div className="bg-card rounded-xl border border-border p-4 mb-5 shadow-sm">
          <div className="flex items-center gap-3">
            <Calendar size={16} className="text-primary shrink-0" />
            <span className="text-sm font-semibold text-foreground">Select Month:</span>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select month" />
              </SelectTrigger>
              <SelectContent>
                {availableMonths.map(m => (
                  <SelectItem key={m} value={m}>{formatMonthLabel(m)}</SelectItem>
                ))}
                {!availableMonths.includes(selectedMonth) && (
                  <SelectItem value={selectedMonth}>{formatMonthLabel(selectedMonth)}</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
            <Skeleton className="h-12 rounded-xl" />
          </div>
        ) : data ? (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Total Billed</p>
                <p className="text-xl font-extrabold text-foreground mt-1">GHC {data.totalBilled.toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{data.billCount} bills issued</p>
              </div>
              <div className="bg-card rounded-xl border border-primary/20 p-4 text-center shadow-sm">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Collected</p>
                <p className="text-xl font-extrabold text-primary mt-1">GHC {data.totalCollected.toFixed(2)}</p>
                <p className="text-[10px] text-primary mt-1 flex items-center justify-center gap-1">
                  <CheckCircle size={9} /> {data.collectionRate}% collection rate
                </p>
              </div>
              <div className="bg-card rounded-xl border border-destructive/20 p-4 text-center shadow-sm">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Outstanding</p>
                <p className="text-xl font-extrabold text-destructive mt-1">GHC {data.outstanding.toFixed(2)}</p>
                <p className="text-[10px] text-destructive mt-1 flex items-center justify-center gap-1">
                  <AlertTriangle size={9} /> Uncollected balance
                </p>
              </div>
            </div>

            {/* Collection progress bar */}
            <div className="bg-card rounded-xl border border-border p-4 mb-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-foreground">
                  Collection Progress — {formatMonthLabel(data.month)}
                </span>
                <RateBadge rate={data.collectionRate} />
              </div>
              <div className="w-full bg-muted rounded-full h-3">
                <div
                  className="h-3 rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${Math.min(100, data.collectionRate)}%` }}
                />
              </div>
              <div className="flex justify-between mt-2 text-[10px] text-muted-foreground">
                <span>GHC 0.00</span>
                <span>GHC {data.totalBilled.toFixed(2)}</span>
              </div>
            </div>

            {data.billCount === 0 && (
              <div className="bg-card rounded-2xl border border-border p-8 text-center">
                <p className="font-semibold text-foreground">No billing data for {formatMonthLabel(data.month)}</p>
                <p className="text-sm text-muted-foreground mt-1">Select a different month to view the report</p>
              </div>
            )}

            <p className="text-[10px] text-muted-foreground text-center">
              All amounts in Ghana Cedis (GHC) · Data sourced from Water Readings · For enquiries call +233591189163
            </p>
          </>
        ) : (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <p className="font-semibold text-foreground">No billing data found</p>
            <p className="text-sm text-muted-foreground mt-1">Record some meter readings to see the report</p>
          </div>
        )}
      </div>
    </div>
  );
}
