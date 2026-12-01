import { useEffect, useState, useCallback } from 'react';
import { getPayments, GetPaymentsOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { RefreshCw, Search, Printer, Download } from 'lucide-react';
import { toast } from 'sonner';
import { getLogoBase64, printBanner, openPrintWindow } from '@/utils/printUtils';

type Payment = GetPaymentsOutputType['payments'][0];

const formatDate = (d?: string) => {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  return isNaN(date.getTime()) ? d : date.toLocaleDateString();
};

const methodColor: Record<string, string> = {
  'Cash': 'bg-green-100 text-green-700',
  'Mobile Money': 'bg-purple-100 text-purple-700',
  'Bank Transfer': 'bg-blue-100 text-blue-700',
  'Credit Balance': 'bg-teal-100 text-teal-700',
};

function buildPrintHtml(
  logoSrc: string,
  rows: string,
  count: number,
  total: string,
  generatedAt: string,
  year: number,
) {
  const TH = `background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:9px;font-weight:700;border:none;`;
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Payment Records – WATSAN</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0;}
    body{font-family:Arial,Helvetica,sans-serif;background:#fff;color:#111;padding:24px 28px;}
    .watermark{color:#1e3a8a;opacity:0.04;font-size:90px;font-weight:900;position:fixed;top:45%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);pointer-events:none;white-space:nowrap;}
    table{border-collapse:collapse;}
    @media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}}
  </style>
</head>
<body>
  <div class="watermark">WATSAN</div>
  ${printBanner(logoSrc)}

  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:10px;">
    <tr>
      <td>
        <div style="font-size:15px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1.5px;">Payment Records</div>
        <div style="font-size:9px;color:#999;margin-top:3px;">Generated: ${generatedAt}</div>
      </td>
      <td align="right" style="font-size:9px;color:#999;vertical-align:top;">${count} record${count !== 1 ? 's' : ''}</td>
    </tr>
  </table>

  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px;border:1px solid #dde3f0;">
    <tr>
      <td width="33%" style="padding:14px 16px;border-right:1px solid #dde3f0;vertical-align:middle;">
        <div style="font-size:30px;font-weight:900;color:#1e3a8a;line-height:1;">${count}</div>
        <div style="font-size:10px;color:#888;margin-top:4px;">Total Transactions</div>
      </td>
      <td width="67%" style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#1e3a8a;padding:14px 20px;vertical-align:middle;text-align:right;">
        <div style="font-size:10px;color:#a8bce0;text-transform:uppercase;letter-spacing:0.5px;">Total Amount Collected</div>
        <div style="font-size:28px;font-weight:900;color:#fff;margin-top:4px;letter-spacing:0.5px;">GHC ${total}</div>
      </td>
    </tr>
  </table>

  <table width="100%" cellpadding="0" cellspacing="0">
    <thead>
      <tr>
        <th style="${TH}text-align:center;width:24px;">#</th>
        <th style="${TH}">Receipt No.</th>
        <th style="${TH}">Customer</th>
        <th style="${TH}">Location</th>
        <th style="${TH}">Date &amp; Time</th>
        <th style="${TH}">Type</th>
        <th style="${TH}">Method</th>
        <th style="${TH}text-align:right;">Amount (GHC)</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="7" style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#eef1f8;padding:9px 8px;font-size:11px;font-weight:800;text-align:right;color:#1e3a8a;border-top:2px solid #1e3a8a;">TOTAL</td>
        <td style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#eef1f8;padding:9px 8px;font-size:12px;font-weight:900;text-align:right;color:#1e3a8a;border-top:2px solid #1e3a8a;">GHC ${total}</td>
      </tr>
    </tfoot>
  </table>

  <div style="border-top:1px solid #e5e7eb;padding-top:10px;margin-top:22px;text-align:center;font-size:9px;color:#aaa;line-height:1.8;">
    <p>This is an official document from Tsrukpe-Tota Water &amp; Sanitation (WATSAN).</p>
    <p>&copy; ${year} All rights reserved.</p>
  </div>
</body>
</html>`;
}

export default function RecordsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const PAGE_SIZE = 50;

  const load = useCallback(async () => {
    try {
      const res = await getPayments({ limit: PAGE_SIZE });
      setPayments(res.payments);
      setOffset(res.payments.length);
      setHasMore(res.hasMore);
      setLastUpdated(new Date());
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await getPayments({ limit: PAGE_SIZE });
      setPayments(res.payments);
      setOffset(res.payments.length);
      setHasMore(res.hasMore);
      setLastUpdated(new Date());
    } finally {
      setRefreshing(false);
    }
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await getPayments({ limit: PAGE_SIZE, offset });
      setPayments(prev => [...prev, ...res.payments]);
      setOffset(prev => prev + res.payments.length);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => { load(); }, [load]);

  const filtered = payments.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !q || p.fullName?.toLowerCase().includes(q) || p.receiptNumber?.toLowerCase().includes(q) || p.housePlotNumber?.toLowerCase().includes(q) || p.collectedBy?.toLowerCase().includes(q);
    const matchType = typeFilter === 'all' || p.paymentType === typeFilter;
    const matchMethod = methodFilter === 'all' || p.paymentMethod === methodFilter;
    return matchSearch && matchType && matchMethod;
  });

  const totalAmount = filtered.reduce((sum, p) => sum + (p.amountPaid ?? 0), 0);
  const totalFmt = totalAmount.toLocaleString('en-GH', { minimumFractionDigits: 2 });
  const generatedAt = new Date().toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

  const handlePrint = async () => {
    const logoSrc = await getLogoBase64();
    const rows = filtered.map((p, i) => {
      const dt = p.paymentTimestamp
        ? new Date(p.paymentTimestamp).toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
        : formatDate(p.paymentDate ?? undefined);
      const rowBg = i % 2 === 1
        ? '-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#f5f7fc;'
        : '';
      return `<tr style="border-bottom:1px solid #e8eaf0;${rowBg}">
        <td style="padding:7px 8px;font-size:10px;color:#888;text-align:center;">${i + 1}</td>
        <td style="padding:7px 8px;font-size:10px;font-family:monospace;color:#1e3a8a;font-weight:600;">${p.receiptNumber || '—'}</td>
        <td style="padding:7px 8px;font-size:10px;font-weight:600;">${p.fullName || '—'}</td>
        <td style="padding:7px 8px;font-size:10px;">${p.housePlotNumber || '—'}</td>
        <td style="padding:7px 8px;font-size:10px;">${dt}</td>
        <td style="padding:7px 8px;font-size:10px;">${p.paymentType || '—'}</td>
        <td style="padding:7px 8px;font-size:10px;">${p.paymentMethod || '—'}</td>
        <td style="padding:7px 8px;font-size:10px;text-align:right;font-weight:700;color:#1e3a8a;">${(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</td>
      </tr>`;
    }).join('');

    openPrintWindow(
      buildPrintHtml(logoSrc, rows, filtered.length, totalFmt, generatedAt, new Date().getFullYear()),
      1050,
      900,
    );
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4" style={{ backgroundImage: "linear-gradient(rgba(241,245,252,0.85), rgba(241,245,252,0.9)), url('https://images.fillout.com/650474/6zxgdaf1kb/generated-images/9JiCjUmGQmV4aZAPzKJWPk/img_-rezG6M8ymoLqGxz.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-1">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Payment Records</h2>
            <p className="text-sm mt-0.5">
              <span className="text-muted-foreground">{filtered.length} record{filtered.length !== 1 ? 's' : ''} · Total: </span>
              <span className="text-primary font-bold">GHC {totalFmt}</span>
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint} className="flex items-center gap-1.5">
              <Printer size={14} /> Print
            </Button>
            <Button size="sm" onClick={handlePrint} className="flex items-center gap-1.5 bg-primary text-primary-foreground">
              <Download size={14} /> PDF
            </Button>
            <Button variant="outline" size="icon" onClick={handleRefresh} disabled={refreshing} title="Refresh" className="h-8 w-8">
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            </Button>
          </div>
        </div>

        {lastUpdated && (
          <p className="text-xs text-muted-foreground mb-3">Last updated: {lastUpdated.toLocaleTimeString()}</p>
        )}

        {/* Total collected — always visible */}
        <div className="sticky top-[68px] md:top-2 z-30 mb-4 rounded-2xl bg-primary text-primary-foreground shadow-lg px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider opacity-80">Total Amount Collected</p>
            <p className="text-2xl font-black mt-0.5">GHC {totalFmt}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold">{filtered.length}</p>
            <p className="text-[11px] opacity-80">transaction{filtered.length !== 1 ? 's' : ''}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="space-y-2 mb-5">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, receipt number, or plot..." className="pl-9 bg-card" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="bg-card"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="Monthly Water Bill">Water Bill</SelectItem>
                <SelectItem value="New Connection Fee">New Connection Fee</SelectItem>
                <SelectItem value="Sanitation Levy">Sanitation Levy</SelectItem>
                <SelectItem value="Sanitation Levy">Sanitation Levy</SelectItem>
                <SelectItem value="Credit Applied">Credit Applied</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Select value={methodFilter} onValueChange={setMethodFilter}>
              <SelectTrigger className="bg-card"><SelectValue placeholder="All Methods" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Methods</SelectItem>
                <SelectItem value="Cash">Cash</SelectItem>
                <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                <SelectItem value="Credit Balance">Credit Balance</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Records */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <p className="text-muted-foreground">No payments found.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((p) => (
              <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground text-base">{p.fullName || 'N/A'}</span>
                      {p.receiptNumber && (
                        <span className="text-xs text-primary font-mono bg-primary/10 px-2 py-0.5 rounded-full">#{p.receiptNumber}</span>
                      )}
                      {p.paymentType === 'Credit Applied' && (
                        <span className="text-[10px] font-semibold bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full">Credit Applied</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-3 mt-1 text-xs text-muted-foreground">
                      {p.housePlotNumber && <span>Plot: {p.housePlotNumber}</span>}
                      {p.paymentType && <span>· {p.paymentType}</span>}
                      {p.collectedBy && <span>· Collected by: <span className="font-medium text-foreground">{p.collectedBy}</span></span>}
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      {p.paymentMethod && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${methodColor[p.paymentMethod] ?? 'bg-muted text-muted-foreground'}`}>
                          {p.paymentMethod}
                        </span>
                      )}
                      <span className="text-primary font-bold text-base">GHC {(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</span>
                      {(p.paymentTimestamp || p.paymentDate) && (
                        <span className="text-xs text-muted-foreground ml-auto">
                          {p.paymentTimestamp
                            ? new Date(p.paymentTimestamp).toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
                            : formatDate(p.paymentDate ?? undefined)}
                        </span>
                      )}
                    </div>
                    {p.notes && <p className="text-xs text-muted-foreground italic mt-2">Note: {p.notes}</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Load more */}
      {!loading && hasMore && filtered.length > 0 && (
        <div className="max-w-2xl mx-auto px-4 pb-6 flex justify-center">
          <Button variant="outline" onClick={handleLoadMore} disabled={loadingMore} className="flex items-center gap-2">
            {loadingMore ? <><RefreshCw size={14} className="animate-spin" /> Loading…</> : 'Load more records'}
          </Button>
        </div>
      )}

    </div>
  );
}
