import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccountingReport, downloadAccountingReport, GetAccountingReportOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { ArrowLeft, Download, FileText, TrendingUp, TrendingDown, BarChart3, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

type MonthRow = GetAccountingReportOutputType['months'][0];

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
  const Icon = rate >= 50 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${color}`}>
      <Icon size={10} /> {rate}%
    </span>
  );
}

export default function AccountingReportPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<GetAccountingReportOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getAccountingReport({});
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const res = await downloadAccountingReport({});
      window.open(res.url, '_blank');
      toast.success('PDF report generated successfully');
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      setDownloading(false);
    }
  };

  const grand = data?.grandTotal;
  const grandRate = grand && grand.totalBilled > 0
    ? Math.round((grand.totalCollected / grand.totalBilled) * 1000) / 10
    : 0;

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
            disabled={downloading || !data}
            size="sm"
            className="bg-primary text-primary-foreground font-bold flex items-center gap-1.5 text-xs"
          >
            {downloading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            {downloading ? 'Generating...' : 'Download PDF'}
          </Button>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
            <Skeleton className="h-80 rounded-xl" />
          </div>
        ) : data && grand ? (
          <>
            {/* Grand totals */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Total Billed</p>
                <p className="text-xl font-extrabold text-foreground mt-1">GHC {grand.totalBilled.toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{grand.billCount} bills issued</p>
              </div>
              <div className="bg-card rounded-xl border border-primary/20 p-4 text-center shadow-sm">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Collected</p>
                <p className="text-xl font-extrabold text-primary mt-1">GHC {grand.totalCollected.toFixed(2)}</p>
                <p className="text-[10px] text-primary mt-1 flex items-center justify-center gap-1">
                  <CheckCircle size={9} /> {grandRate}% collection rate
                </p>
              </div>
              <div className="bg-card rounded-xl border border-destructive/20 p-4 text-center shadow-sm">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Outstanding</p>
                <p className="text-xl font-extrabold text-destructive mt-1">GHC {grand.outstanding.toFixed(2)}</p>
                <p className="text-[10px] text-destructive mt-1 flex items-center justify-center gap-1">
                  <AlertTriangle size={9} /> Uncollected balance
                </p>
              </div>
            </div>

            {/* Collection progress bar */}
            <div className="bg-card rounded-xl border border-border p-4 mb-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-foreground">Overall Collection Progress</span>
                <span className="text-xs font-bold text-primary">{grandRate}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-3">
                <div
                  className="h-3 rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${Math.min(100, grandRate)}%` }}
                />
              </div>
              <div className="flex justify-between mt-2 text-[10px] text-muted-foreground">
                <span>GHC 0.00</span>
                <span>GHC {grand.totalBilled.toFixed(2)}</span>
              </div>
            </div>

            {/* Monthly breakdown table */}
            <div className="mb-3">
              <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <FileText size={14} className="text-primary" />
                Monthly Breakdown
                <span className="text-xs font-normal text-muted-foreground">({data.months.length} month{data.months.length !== 1 ? 's' : ''})</span>
              </h3>
            </div>

            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm mb-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-primary/5 border-b border-border">
                      <th className="text-left px-4 py-3 font-bold text-foreground text-xs">Month</th>
                      <th className="text-right px-3 py-3 font-bold text-foreground text-xs">Bills</th>
                      <th className="text-right px-3 py-3 font-bold text-foreground text-xs">Billed (GHC)</th>
                      <th className="text-right px-3 py-3 font-bold text-foreground text-xs">Collected (GHC)</th>
                      <th className="text-right px-3 py-3 font-bold text-foreground text-xs">Owing (GHC)</th>
                      <th className="text-right px-4 py-3 font-bold text-foreground text-xs">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.months.map((m, i) => (
                      <MonthRowItem key={m.month} row={m} even={i % 2 === 0} />
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-primary/5 border-t-2 border-primary/20">
                      <td className="px-4 py-3 font-extrabold text-foreground text-xs">GRAND TOTAL</td>
                      <td className="px-3 py-3 text-right font-extrabold text-foreground text-xs">{grand.billCount}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-foreground text-xs">{grand.totalBilled.toFixed(2)}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-primary text-xs">{grand.totalCollected.toFixed(2)}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-destructive text-xs">{grand.outstanding.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right"><RateBadge rate={grandRate} /></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground text-center">
              All amounts in Ghana Cedis (GHC) · Data sourced from Water Readings · For enquiries call +233591189163
            </p>
          </>
        ) : (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <FileText size={36} className="text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground">No billing data found</p>
            <p className="text-sm text-muted-foreground mt-1">Record some meter readings to see the report</p>
          </div>
        )}
      </div>
    </div>
  );
}

function MonthRowItem({ row, even }: { row: MonthRow; even: boolean }) {
  return (
    <tr className={`border-b border-border last:border-0 ${even ? 'bg-muted/30' : ''} hover:bg-muted/50 transition-colors`}>
      <td className="px-4 py-3 font-semibold text-foreground text-xs whitespace-nowrap">{formatMonthLabel(row.month)}</td>
      <td className="px-3 py-3 text-right text-muted-foreground text-xs">{row.billCount}</td>
      <td className="px-3 py-3 text-right font-semibold text-foreground text-xs">{row.totalBilled.toFixed(2)}</td>
      <td className="px-3 py-3 text-right text-foreground text-xs">{row.totalCollected.toFixed(2)}</td>
      <td className="px-3 py-3 text-right text-destructive font-medium text-xs">{row.outstanding.toFixed(2)}</td>
      <td className="px-4 py-3 text-right"><RateBadge rate={row.collectionRate} /></td>
    </tr>
  );
}
