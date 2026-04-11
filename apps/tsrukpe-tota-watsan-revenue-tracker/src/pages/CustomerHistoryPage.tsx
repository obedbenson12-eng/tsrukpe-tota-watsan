import { useState, useRef, useEffect } from 'react';
import { getPayments, getCustomers, GetCustomersOutputType, GetPaymentsOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Search, Printer, User, Phone, MapPin, Zap,
  Calendar, CheckCircle, Clock, X, Download,
} from 'lucide-react';
import { toast } from 'sonner';

const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

async function logoToBase64(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch { return url; }
}

type Customer = GetCustomersOutputType['customers'][0];
type Payment = GetPaymentsOutputType['payments'][0];

const PERIODS = [
  { label: '1 Month',  value: '1m',  months: 1 },
  { label: '3 Months', value: '3m',  months: 3 },
  { label: '6 Months', value: '6m',  months: 6 },
  { label: '1 Year',   value: '1y',  months: 12 },
  { label: 'All Time', value: 'all', months: 0 },
];

const methodColor: Record<string, string> = {
  'Cash': 'bg-green-100 text-green-700',
  'Mobile Money': 'bg-purple-100 text-purple-700',
  'Bank Transfer': 'bg-blue-100 text-blue-700',
};

function formatDateTime(ts?: string, date?: string) {
  if (ts) {
    return new Date(ts).toLocaleString('en-GH', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
  }
  if (date) {
    const d = new Date(date.includes('T') ? date : date + 'T00:00:00');
    return isNaN(d.getTime()) ? date : d.toLocaleDateString('en-GH', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  return '—';
}

export default function CustomerHistoryPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [period, setPeriod] = useState('1y');

  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([getCustomers({}), getPayments({ limit: 500 })]).then(([c, p]) => {
      setCustomers(c.customers);
      setAllPayments(p.payments);
    }).catch(() => toast.error('Failed to load data.')).finally(() => setDataLoading(false));
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filteredCustomers = searchQuery.trim().length > 0
    ? customers.filter(c => {
        const q = searchQuery.toLowerCase();
        return c.fullName?.toLowerCase().includes(q) || c.meterNumber?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || c.phoneNumber?.includes(q);
      })
    : [];

  // Get payments for selected customer within selected period
  const customerPayments = (() => {
    if (!selectedCustomer) return [];
    const name = selectedCustomer.fullName?.toLowerCase() ?? '';
    const all = allPayments.filter(p => p.fullName?.toLowerCase() === name);

    const sel = PERIODS.find(p => p.value === period);
    if (!sel || sel.months === 0) return all;

    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - sel.months);

    return all.filter(p => {
      const ts = p.paymentTimestamp || (p.paymentDate ? p.paymentDate + 'T00:00:00' : null);
      if (!ts) return false;
      return new Date(ts) >= cutoff;
    });
  })();

  // Sort newest first
  const sortedPayments = [...customerPayments].sort((a, b) => {
    const ta = a.paymentTimestamp || a.paymentDate || '';
    const tb = b.paymentTimestamp || b.paymentDate || '';
    return tb.localeCompare(ta);
  });

  const totalPaid = sortedPayments.reduce((s, p) => s + (p.amountPaid ?? 0), 0);
  const periodLabel = PERIODS.find(p => p.value === period)?.label ?? '';

  const handlePrint = async () => {
    if (!selectedCustomer || sortedPayments.length === 0) return;
    const logoSrc = await logoToBase64(LOGO_URL);
    const generatedAt = new Date().toLocaleString('en-GH', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });

    const rows = sortedPayments.map((p, i) => `
      <tr style="border-bottom:1px solid #e8eaf0;">
        <td style="padding:7px 10px;font-size:11px;color:#666;">${i + 1}</td>
        <td style="padding:7px 10px;font-size:11px;font-family:monospace;">${p.receiptNumber || '—'}</td>
        <td style="padding:7px 10px;font-size:11px;">${formatDateTime(p.paymentTimestamp ?? undefined, p.paymentDate ?? undefined)}</td>
        <td style="padding:7px 10px;font-size:11px;">${p.paymentType || '—'}</td>
        <td style="padding:7px 10px;font-size:11px;">${p.paymentMethod || '—'}</td>
        <td style="padding:7px 10px;font-size:11px;text-align:right;font-weight:600;">${(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</td>
      </tr>`).join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Payment History – ${selectedCustomer.fullName}</title>
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:Arial,Helvetica,sans-serif; background:#fff; color:#111; padding:30px 36px; }
    .watermark { color:#1e3a8a; opacity:0.04; font-size:100px; font-weight:900; position:fixed; top:45%; left:50%; transform:translate(-50%,-50%) rotate(-30deg); pointer-events:none; white-space:nowrap; }
    @media print {
      .th-bg { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
      .total-td { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
    }
  </style>
</head>
<body>
  <div class="watermark">WATSAN</div>

  <!-- LOGO BANNER -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-bottom:3px solid #1e3a8a;margin-bottom:14px;">
    <tr>
      <td align="center" style="padding-bottom:12px;">
        <img src="${logoSrc}" width="100" height="100" style="display:block;margin:0 auto;object-fit:contain;" alt="WATSAN Logo"/>
        <div style="font-size:18px;font-weight:900;color:#1e3a8a;margin-top:7px;">Tsrukpe-Tota WATSAN</div>
        <div style="font-size:11px;color:#555;margin-top:3px;">Water &amp; Sanitation — Revenue Collection</div>
        <div style="font-size:10px;color:#888;margin-top:2px;">Community Water &amp; Sanitation Agency</div>
      </td>
    </tr>
  </table>

  <!-- REPORT TITLE -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px;">
    <tr>
      <td><div style="font-size:16px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1px;">Payment History Report</div></td>
      <td align="right" style="font-size:10px;color:#888;line-height:1.7;">
        <div>Period: ${periodLabel}</div>
        <div>Generated: ${generatedAt}</div>
      </td>
    </tr>
  </table>

  <!-- CUSTOMER INFO -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
    <tr>
      <td style="background:#f4f6fb;border-radius:6px;padding:12px 14px;">
        <div style="font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#1e3a8a;margin-bottom:8px;">Customer Details</div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="font-size:14px;font-weight:700;padding-bottom:6px;" colspan="4">${selectedCustomer.fullName}</td>
          </tr>
          <tr>
            ${selectedCustomer.phoneNumber ? `<td style="color:#666;font-size:11px;padding:2px 12px 2px 0;">Phone: <strong style="color:#111">${selectedCustomer.phoneNumber}</strong></td>` : ''}
            ${selectedCustomer.location ? `<td style="color:#666;font-size:11px;padding:2px 12px 2px 0;">Location: <strong style="color:#111">${selectedCustomer.location}</strong></td>` : ''}
            ${selectedCustomer.meterNumber ? `<td style="color:#666;font-size:11px;padding:2px 12px 2px 0;">Meter No.: <strong style="color:#111">${selectedCustomer.meterNumber}</strong></td>` : ''}
            ${selectedCustomer.status ? `<td style="color:#666;font-size:11px;padding:2px 0;">Status: <strong style="color:#111">${selectedCustomer.status}</strong></td>` : ''}
          </tr>
        </table>
      </td>
    </tr>
  </table>

  <!-- SUMMARY BOXES -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;border-collapse:separate;border-spacing:12px 0;">
    <tr>
      <td width="30%" style="background:#f4f6fb;border-radius:6px;padding:12px 14px;text-align:center;">
        <div style="font-size:22px;font-weight:900;color:#111;">${sortedPayments.length}</div>
        <div style="font-size:10px;color:#888;margin-top:2px;">Total Transactions</div>
      </td>
      <td width="70%" style="background:#1e3a8a;border-radius:6px;padding:12px 18px;text-align:right;">
        <div style="font-size:10px;color:#cdd5f0;">Total Amount Paid · ${periodLabel}</div>
        <div style="font-size:22px;font-weight:900;color:#fff;margin-top:2px;">GHC ${totalPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</div>
      </td>
    </tr>
  </table>

  <!-- PAYMENTS TABLE -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:18px;">
    <thead>
      <tr>
        <th class="th-bg" style="background:#1e3a8a;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">#</th>
        <th class="th-bg" style="background:#1e3a8a;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Receipt No.</th>
        <th class="th-bg" style="background:#1e3a8a;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Date &amp; Time</th>
        <th class="th-bg" style="background:#1e3a8a;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Type</th>
        <th class="th-bg" style="background:#1e3a8a;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Method</th>
        <th class="th-bg" style="background:#1e3a8a;color:#fff;padding:8px 10px;text-align:right;font-size:10px;font-weight:600;">Amount (GHC)</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
      <tr>
        <td class="total-td" colspan="5" style="background:#f4f6fb;padding:8px 10px;font-size:12px;font-weight:700;text-align:right;">TOTAL</td>
        <td class="total-td" style="background:#f4f6fb;padding:8px 10px;font-size:12px;font-weight:900;text-align:right;color:#1e3a8a;">GHC ${totalPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</td>
      </tr>
    </tbody>
  </table>

  <!-- SIGNATURE -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;margin-bottom:18px;">
    <tr>
      <td width="48%" style="border-top:1px solid #ccc;padding-top:8px;font-size:10px;color:#888;">
        Prepared by: ___________________________<br/><br/>Signature: ___________________________
      </td>
      <td width="4%"></td>
      <td width="48%" style="border-top:1px solid #ccc;padding-top:8px;font-size:10px;color:#888;">
        Date: ___________________________<br/><br/>Official Stamp:
      </td>
    </tr>
  </table>

  <!-- FOOTER -->
  <div style="border-top:1px solid #e5e7eb;padding-top:10px;text-align:center;font-size:9.5px;color:#aaa;line-height:1.7;">
    <p>This is an official document from Tsrukpe-Tota Water &amp; Sanitation (WATSAN).</p>
    <p>&copy; ${new Date().getFullYear()} All rights reserved.</p>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=820,height=1000');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    setTimeout(() => win.print(), 800);
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="flex items-start justify-between mb-6 print:hidden">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Customer Payment History</h2>
            <p className="text-muted-foreground text-sm mt-1">Search a customer to view & print their payment records</p>
          </div>
          {selectedCustomer && sortedPayments.length > 0 && (
            <div className="flex gap-2">
              <Button onClick={handlePrint} variant="outline" className="flex items-center gap-2">
                <Printer size={15} /> Print
              </Button>
              <Button onClick={handlePrint} className="bg-primary text-primary-foreground flex items-center gap-2">
                <Download size={15} /> Download PDF
              </Button>
            </div>
          )}
        </div>

        {/* Search + Period */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-5 print:hidden">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Customer search */}
            <div ref={searchRef} className="relative flex-1">
              {selectedCustomer ? (
                <div className="flex items-center justify-between gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <User size={15} className="text-primary flex-shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-foreground">{selectedCustomer.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedCustomer.meterNumber && `Meter: ${selectedCustomer.meterNumber}`}
                        {selectedCustomer.location && ` · ${selectedCustomer.location}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setSelectedCustomer(null); setSearchQuery(''); }}
                    className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                    onFocus={() => setShowDropdown(true)}
                    placeholder={dataLoading ? 'Loading customers...' : `Search ${customers.length} customers by name, meter, phone...`}
                    className="pl-9"
                    disabled={dataLoading}
                  />
                  {showDropdown && searchQuery.trim().length > 0 && (
                    <div className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                      {filteredCustomers.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-muted-foreground text-center">No customer found</div>
                      ) : (
                        <ul className="max-h-56 overflow-y-auto">
                          {filteredCustomers.map(c => (
                            <li key={c.id}>
                              <button
                                type="button"
                                onClick={() => { setSelectedCustomer(c); setSearchQuery(''); setShowDropdown(false); }}
                                className="w-full text-left px-4 py-3 hover:bg-primary/5 transition-colors border-b border-border last:border-0"
                              >
                                <p className="font-semibold text-sm text-foreground">{c.fullName}</p>
                                <p className="text-xs text-muted-foreground">
                                  {[c.meterNumber && `Meter: ${c.meterNumber}`, c.location, c.phoneNumber].filter(Boolean).join(' · ')}
                                </p>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Period selector */}
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-full sm:w-36 bg-muted">
                <Calendar size={13} className="mr-1 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map(p => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* No customer selected */}
        {!selectedCustomer && (
          <div className="bg-card rounded-2xl border border-border p-14 text-center print:hidden">
            <User size={40} className="text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground">Select a Customer</p>
            <p className="text-sm text-muted-foreground mt-1">Search by name, meter number, or phone to load their payment history</p>
          </div>
        )}

        {/* Results */}
        {selectedCustomer && (
          <>
            {/* ===== SCREEN VIEW ===== */}
            <div className="print:hidden">
              {/* Customer info card */}
              <div className="bg-card rounded-2xl border border-border p-5 mb-4 shadow-sm">
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  <span className="flex items-center gap-1.5 font-bold text-foreground text-base">
                    <User size={15} className="text-primary" /> {selectedCustomer.fullName}
                  </span>
                  {selectedCustomer.phoneNumber && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Phone size={12} /> {selectedCustomer.phoneNumber}
                    </span>
                  )}
                  {selectedCustomer.location && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <MapPin size={12} /> {selectedCustomer.location}
                    </span>
                  )}
                  {selectedCustomer.meterNumber && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Zap size={12} /> {selectedCustomer.meterNumber}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${selectedCustomer.status === 'Active' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {selectedCustomer.status}
                  </span>
                  {selectedCustomer.connectionType && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                      {selectedCustomer.connectionType}
                    </span>
                  )}
                </div>
              </div>

              {/* Summary strip */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
                  <p className="text-2xl font-bold text-foreground">{sortedPayments.length}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Payments</p>
                </div>
                <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm col-span-2">
                  <p className="text-xl font-bold text-primary">GHC {totalPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Total Paid · {periodLabel}</p>
                </div>
              </div>

              {/* Payment list */}
              {sortedPayments.length === 0 ? (
                <div className="bg-card rounded-2xl border border-border p-10 text-center">
                  <Clock size={32} className="text-muted-foreground mx-auto mb-2" />
                  <p className="font-semibold text-foreground">No payments found</p>
                  <p className="text-sm text-muted-foreground mt-1">No payments recorded for {selectedCustomer.fullName} in the last {periodLabel.toLowerCase()}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedPayments.map((p, i) => (
                    <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                              #{p.receiptNumber || `PMT-${String(i + 1).padStart(3, '0')}`}
                            </span>
                            {p.paymentType && (
                              <span className="text-xs text-muted-foreground">{p.paymentType}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-2">
                            {p.paymentMethod && (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${methodColor[p.paymentMethod] ?? 'bg-muted text-muted-foreground'}`}>
                                {p.paymentMethod}
                              </span>
                            )}
                            <span className="font-bold text-primary text-lg">
                              GHC {(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 mt-1.5 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Calendar size={10} /> {formatDateTime(p.paymentTimestamp ?? undefined, p.paymentDate ?? undefined)}
                            </span>
                            {p.collectedBy && <span>Collected by: <span className="font-medium text-foreground">{p.collectedBy}</span></span>}
                          </div>
                          {p.notes && <p className="text-xs italic text-muted-foreground mt-1">Note: {p.notes}</p>}
                        </div>
                        <CheckCircle size={18} className="text-primary flex-shrink-0 mt-1" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Print handled via window.open in handlePrint() */}
          </>
        )}
      </div>
    </div>
  );
}
