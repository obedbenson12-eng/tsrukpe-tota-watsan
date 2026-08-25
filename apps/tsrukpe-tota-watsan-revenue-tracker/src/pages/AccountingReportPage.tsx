import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccountingReport, GetAccountingReportOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { ArrowLeft, Download, FileText, TrendingUp } from 'lucide-react';

type MonthRow = GetAccountingReportOutputType['months'][0];

function formatMonthLabel(ym: string): string {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-');
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
}

function rateColor(rate: number): string {
  if (rate >= 80) return 'bg-primary/10 text-primary';
  if (rate >= 50) return 'bg-amber-100 text-amber-700';
  return 'bg-destructive/10 text-destructive';
}

function downloadCsv(months: MonthRow[], grand: GetAccountingReportOutputType['grandTotal']) {
  const header = 'Month,Bills,Total Billed (GHC),Collected (GHC),Outstanding (GHC),Collection %';
  const rows = months.map(m =>
    `${formatMonthLabel(m.month)},${m.billCount},${m.totalBilled.toFixed(2)},${m.totalCollected.toFixed(2)},${m.outstanding.toFixed(2)},${m.collectionRate}%`
  );
  rows.push(`Grand Total,${grand.billCount},${grand.totalBilled.toFixed(2)},${grand.totalCollected.toFixed(2)},${grand.outstanding.toFixed(2)},${grand.collectionRate}%`);
  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `WATSAN_Accounting_Report_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AccountingReportPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<GetAccountingReportOutputType | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await getAccountingReport({});
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/billing')} className="p-2 rounded-xl bg-card border border-border hover:bg-muted transition-colors">
              <ArrowLeft size={16} />
            </button>
            <div>
              <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <FileText size={22} className="text-primary" /> Accounting Report
              </h2>
              <p className="text-muted-foreground text-sm mt-0.5">Monthly billing &amp; collection summary</p>
            </div>
          </div>
          {data && (
            <Button onClick={() => downloadCsv(data.months, data.grandTotal)} variant="outline" size="sm" className="flex items-center gap-1.5 text-xs font-semibold">
              <Download size={13} /> Download CSV
            </Button>
          )}
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
            <Skeleton className="h-64 rounded-xl" />
          </div>
        ) : data ? (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <SummaryCard label="Total Billed" value={data.grandTotal.totalBilled} />
              <SummaryCard label="Total Collected" value={data.grandTotal.totalCollected} color="text-primary" />
              <SummaryCard label="Outstanding" value={data.grandTotal.outstanding} color="text-destructive" />
            </div>

            {/* Monthly breakdown */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted">
                      <th className="text-left px-4 py-3 font-semibold text-foreground">Month</th>
                      <th className="text-right px-3 py-3 font-semibold text-foreground">Bills</th>
                      <th className="text-right px-3 py-3 font-semibold text-foreground">Billed</th>
                      <th className="text-right px-3 py-3 font-semibold text-foreground">Collected</th>
                      <th className="text-right px-3 py-3 font-semibold text-foreground">Owing</th>
                      <th className="text-right px-4 py-3 font-semibold text-foreground">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.months.map(m => (
                      <tr key={m.month} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">{formatMonthLabel(m.month)}</td>
                        <td className="px-3 py-3 text-right text-muted-foreground">{m.billCount}</td>
                        <td className="px-3 py-3 text-right font-semibold text-foreground">{m.totalBilled.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right text-foreground">{m.totalCollected.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right text-destructive font-medium">{m.outstanding.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${rateColor(m.collectionRate)}`}>
                            <TrendingUp size={10} /> {m.collectionRate}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/80">
                      <td className="px-4 py-3 font-bold text-foreground">Grand Total</td>
                      <td className="px-3 py-3 text-right font-bold text-foreground">{data.grandTotal.billCount}</td>
                      <td className="px-3 py-3 text-right font-bold text-foreground">{data.grandTotal.totalBilled.toFixed(2)}</td>
                      <td className="px-3 py-3 text-right font-bold text-primary">{data.grandTotal.totalCollected.toFixed(2)}</td>
                      <td className="px-3 py-3 text-right font-bold text-destructive">{data.grandTotal.outstanding.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${rateColor(data.grandTotal.collectionRate)}`}>
                          <TrendingUp size={10} /> {data.grandTotal.collectionRate}%
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <p className="text-xs text-muted-foreground text-center mt-4">All amounts in GHC · Data from Water Readings table</p>
          </>
        ) : (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <FileText size={36} className="text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground">No billing data found</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
      <p className={`text-lg font-bold ${color ?? 'text-foreground'}`}>GHC {value.toFixed(2)}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}
