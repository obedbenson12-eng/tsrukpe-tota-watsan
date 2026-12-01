import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccountingReport, downloadAccountingReport, GetAccountingReportOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { ArrowLeft, Download, BarChart3, Loader2, CheckCircle, AlertTriangle, Calendar, TrendingUp, TrendingDown } from 'lucide-react';
import { toast } from 'sonner';

type MonthRow = GetAccountingReportOutputType['months'][0];

function formatMonthLabel(ym: string): string {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-');
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
}

function formatMonthShort(ym: string): string {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-');
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString('en-GH', { month: 'short', year: 'numeric' });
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

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function getMonthOffset(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d.toISOString().slice(0, 7);
}

const PRESETS = [
  { label: 'This Month', getFrom: () => getCurrentMonth(), getTo: () => getCurrentMonth() },
  { label: 'Last 3 Months', getFrom: () => getMonthOffset(2), getTo: () => getCurrentMonth() },
  { label: 'Last 6 Months', getFrom: () => getMonthOffset(5), getTo: () => getCurrentMonth() },
  { label: 'Last 12 Months', getFrom: () => getMonthOffset(11), getTo: () => getCurrentMonth() },
  { label: 'Custom Range', getFrom: () => '', getTo: () => '' },
];

export default function AccountingReportPage() {
  const navigate = useNavigate();
  const [preset, setPreset] = useState('Last 3 Months');
  const [fromMonth, setFromMonth] = useState(getMonthOffset(2));
  const [toMonth, setToMonth] = useState(getCurrentMonth());
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [data, setData] = useState<GetAccountingReportOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async (fm: string, tm: string) => {
    if (!fm || !tm) return;
    setLoading(true);
    try {
      const res = await getAccountingReport({ fromMonth: fm, toMonth: tm });
      setData(res);
      if (res.availableMonths.length > 0) setAvailableMonths(res.availableMonths);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(fromMonth, toMonth); }, [fromMonth, toMonth, load]);

  const handlePreset = (label: string) => {
    setPreset(label);
    const p = PRESETS.find(pr => pr.label === label);
    if (p && label !== 'Custom Range') {
      setFromMonth(p.getFrom());
      setToMonth(p.getTo());
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const res = await downloadAccountingReport({ fromMonth, toMonth });
      window.open(res.url, '_blank');
      toast.success('PDF report generated successfully');
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      setDownloading(false);
    }
  };

  const grand = data?.grandTotal;
  const periodLabel = fromMonth === toMonth
    ? formatMonthLabel(fromMonth)
    : `${formatMonthShort(fromMonth)} – ${formatMonthShort(toMonth)}`;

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
            disabled={downloading || loading || !fromMonth || !toMonth}
            size="sm"
            className="bg-primary text-primary-foreground font-bold flex items-center gap-1.5 text-xs"
          >
            {downloading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            {downloading ? 'Generating...' : 'Download PDF'}
          </Button>
        </div>

        {/* Period selector */}
        <div className="bg-card rounded-xl border border-border p-4 mb-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <Calendar size={16} className="text-primary shrink-0" />
            <span className="text-sm font-semibold text-foreground">Report Period</span>
          </div>

          {/* Preset buttons */}
          <div className="flex flex-wrap gap-2">
            {PRESETS.map(p => (
              <button
                key={p.label}
                onClick={() => handlePreset(p.label)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  preset === p.label
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-muted text-foreground border-border hover:bg-muted/80'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Custom month pickers (always visible so staff can also fine-tune after preset) */}
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <label className="text-[10px] text-muted-foreground font-medium uppercase mb-1 block">From</label>
              <Select value={fromMonth} onValueChange={(v) => { setFromMonth(v); setPreset('Custom Range'); }}>
                <SelectTrigger className="w-full text-xs">
                  <SelectValue placeholder="Start month" />
                </SelectTrigger>
                <SelectContent>
                  {availableMonths.map(m => (
                    <SelectItem key={m} value={m}>{formatMonthLabel(m)}</SelectItem>
                  ))}
                  {fromMonth && !availableMonths.includes(fromMonth) && (
                    <SelectItem value={fromMonth}>{formatMonthLabel(fromMonth)}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <span className="text-muted-foreground font-bold mt-4">→</span>
            <div className="flex-1">
              <label className="text-[10px] text-muted-foreground font-medium uppercase mb-1 block">To</label>
              <Select value={toMonth} onValueChange={(v) => { setToMonth(v); setPreset('Custom Range'); }}>
                <SelectTrigger className="w-full text-xs">
                  <SelectValue placeholder="End month" />
                </SelectTrigger>
                <SelectContent>
                  {availableMonths.map(m => (
                    <SelectItem key={m} value={m}>{formatMonthLabel(m)}</SelectItem>
                  ))}
                  {toMonth && !availableMonths.includes(toMonth) && (
                    <SelectItem value={toMonth}>{formatMonthLabel(toMonth)}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
            <Skeleton className="h-40 rounded-xl" />
          </div>
        ) : data && grand ? (
          <>
            {/* Period label */}
            <p className="text-xs text-muted-foreground font-medium mb-3 text-center">
              Showing: <span className="font-bold text-foreground">{periodLabel}</span>
              {data.months.length > 1 && ` · ${data.months.length} months`}
            </p>

            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 mb-4">
              <SummaryCard label="Total Billed" value={`GHC ${grand.totalBilled.toFixed(2)}`} sub={`${grand.billCount} bills`} />
              <SummaryCard label="Cash Collected" value={`GHC ${grand.cashCollected.toFixed(2)}`} variant="primary" />
              <SummaryCard label="Credit Applied" value={`GHC ${grand.creditApplied.toFixed(2)}`} variant="teal" />
              <SummaryCard label="Outstanding" value={`GHC ${grand.outstanding.toFixed(2)}`} variant="danger" />
              <SummaryCard label="Collection Rate" value={`${grand.collectionRate}%`} variant="success" />
            </div>

            {/* Income breakdown by type */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm mb-5">
              <div className="px-4 py-3 bg-primary/5 border-b border-border">
                <h3 className="text-xs font-bold text-foreground">All Money Received · by Type</h3>
              </div>
              {data.incomeBreakdown.length === 0 ? (
                <p className="px-4 py-4 text-xs text-muted-foreground">No payments received in this period</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left px-4 py-2.5 font-bold text-foreground text-[11px]">Type</th>
                      <th className="text-right px-3 py-2.5 font-bold text-foreground text-[11px]">Payments</th>
                      <th className="text-right px-4 py-2.5 font-bold text-foreground text-[11px]">Amount (GHC)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.incomeBreakdown.map(b => (
                      <tr key={b.type} className="border-b border-border last:border-0">
                        <td className="px-4 py-2.5 font-semibold text-foreground text-[11px]">{b.type}</td>
                        <td className="px-3 py-2.5 text-right text-muted-foreground text-[11px]">{b.count}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-foreground text-[11px]">{b.total.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-primary/5 border-t-2 border-primary/20">
                      <td className="px-4 py-2.5 font-extrabold text-foreground text-[11px]">TOTAL RECEIVED</td>
                      <td className="px-3 py-2.5 text-right font-extrabold text-foreground text-[11px]">{data.incomeBreakdown.reduce((a, b) => a + b.count, 0)}</td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-primary text-[11px]">{data.incomeTotal.toFixed(2)}</td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>

            {/* Collection progress */}
            <div className="bg-card rounded-xl border border-border p-4 mb-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-foreground">Overall Collection Progress</span>
                <RateBadge rate={grand.collectionRate} />
              </div>
              <div className="w-full bg-muted rounded-full h-3">
                <div
                  className="h-3 rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${Math.min(100, grand.collectionRate)}%` }}
                />
              </div>
              <div className="flex justify-between mt-2 text-[10px] text-muted-foreground">
                <span>GHC 0.00</span>
                <span>GHC {grand.totalBilled.toFixed(2)}</span>
              </div>
            </div>

            {/* Monthly breakdown table */}
            {data.months.length > 0 && (
              <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm mb-5">
                <div className="px-4 py-3 bg-primary/5 border-b border-border">
                  <h3 className="text-xs font-bold text-foreground">
                    Monthly Breakdown · {data.months.length} month{data.months.length !== 1 ? 's' : ''}
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        <th className="text-left px-4 py-2.5 font-bold text-foreground text-[11px]">Month</th>
                        <th className="text-right px-3 py-2.5 font-bold text-foreground text-[11px]">Bills</th>
                        <th className="text-right px-3 py-2.5 font-bold text-foreground text-[11px]">Billed</th>
                        <th className="text-right px-3 py-2.5 font-bold text-foreground text-[11px]">Cash</th>
                        <th className="text-right px-3 py-2.5 font-bold text-foreground text-[11px]">Credit</th>
                        <th className="text-right px-3 py-2.5 font-bold text-foreground text-[11px]">Total</th>
                        <th className="text-right px-3 py-2.5 font-bold text-foreground text-[11px]">Owing</th>
                        <th className="text-right px-4 py-2.5 font-bold text-foreground text-[11px]">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.months.map((m, i) => (
                        <MonthRowItem key={m.month} row={m} even={i % 2 === 0} />
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-primary/5 border-t-2 border-primary/20">
                        <td className="px-4 py-2.5 font-extrabold text-foreground text-[11px]">TOTAL</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-foreground text-[11px]">{grand.billCount}</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-foreground text-[11px]">{grand.totalBilled.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-primary text-[11px]">{grand.cashCollected.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-teal-600 text-[11px]">{grand.creditApplied.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-foreground text-[11px]">{grand.totalCollected.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-destructive text-[11px]">{grand.outstanding.toFixed(2)}</td>
                        <td className="px-4 py-2.5 text-right"><RateBadge rate={grand.collectionRate} /></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {grand.billCount === 0 && (
              <div className="bg-card rounded-2xl border border-border p-8 text-center">
                <p className="font-semibold text-foreground">No billing data for this period</p>
                <p className="text-sm text-muted-foreground mt-1">Select a different range to view the report</p>
              </div>
            )}

            <p className="text-[10px] text-muted-foreground text-center mt-4">
              All amounts in Ghana Cedis (GHC) · Data sourced from Water Readings &amp; Payments · For enquiries call +233591189163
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

function SummaryCard({ label, value, sub, variant }: { label: string; value: string; sub?: string; variant?: 'primary' | 'danger' | 'success' | 'teal' }) {
  const border = variant === 'primary' ? 'border-primary/20' : variant === 'danger' ? 'border-destructive/20' : variant === 'success' ? 'border-emerald-200' : variant === 'teal' ? 'border-teal-200' : 'border-border';
  const valueColor = variant === 'primary' ? 'text-primary' : variant === 'danger' ? 'text-destructive' : variant === 'success' ? 'text-emerald-600' : variant === 'teal' ? 'text-teal-600' : 'text-foreground';
  return (
    <div className={`bg-card rounded-xl border ${border} p-4 text-center shadow-sm`}>
      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
      <p className={`text-lg font-extrabold ${valueColor} mt-1`}>{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

function MonthRowItem({ row, even }: { row: MonthRow; even: boolean }) {
  return (
    <tr className={`border-b border-border last:border-0 ${even ? 'bg-muted/30' : ''} hover:bg-muted/50 transition-colors`}>
      <td className="px-4 py-2.5 font-semibold text-foreground text-[11px] whitespace-nowrap">{formatMonthLabel(row.month)}</td>
      <td className="px-3 py-2.5 text-right text-muted-foreground text-[11px]">{row.billCount}</td>
      <td className="px-3 py-2.5 text-right font-semibold text-foreground text-[11px]">{row.totalBilled.toFixed(2)}</td>
      <td className="px-3 py-2.5 text-right text-foreground text-[11px]">{row.cashCollected.toFixed(2)}</td>
      <td className="px-3 py-2.5 text-right text-teal-600 text-[11px]">{row.creditApplied.toFixed(2)}</td>
      <td className="px-3 py-2.5 text-right font-semibold text-foreground text-[11px]">{row.totalCollected.toFixed(2)}</td>
      <td className="px-3 py-2.5 text-right text-destructive font-medium text-[11px]">{row.outstanding.toFixed(2)}</td>
      <td className="px-4 py-2.5 text-right"><RateBadge rate={row.collectionRate} /></td>
    </tr>
  );
}
