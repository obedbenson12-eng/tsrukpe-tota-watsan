import { useState, useRef, useEffect } from 'react';
import { getPayments, getCustomers, GetCustomersOutputType, GetPaymentsOutputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import {
  Search, User, Phone, MapPin, Zap, Calendar,
  X, Printer, Loader2, ChevronLeft, ChevronRight,
  Download, CreditCard, TrendingUp, Hash, Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { getLogoBase64, printBanner, printBaseStyle, openPrintWindow } from '@/utils/printUtils';

type Customer = GetCustomersOutputType['customers'][0];
type Payment = GetPaymentsOutputType['payments'][0];

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

function formatDate(ts?: string | null, date?: string | null) {
  const src = ts || (date ? (date.includes('T') ? date : date + 'T00:00:00') : null);
  if (!src) return '—';
  const d = new Date(src);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GH', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTime(ts?: string | null) {
  if (!ts) return '';
  const d = new Date(ts);
  return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GH', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatAmt(n: number) {
  return n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getPaymentsForMonth(all: Payment[], customer: Customer, year: number, month: number) {
  const name = customer.fullName?.toLowerCase() ?? '';
  return all.filter(p => {
    if (p.fullName?.toLowerCase() !== name) return false;
    const ts = p.paymentTimestamp || (p.paymentDate ? p.paymentDate + 'T00:00:00' : null);
    if (!ts) return false;
    const d = new Date(ts);
    return d.getFullYear() === year && d.getMonth() === month;
  }).sort((a, b) => (b.paymentTimestamp || b.paymentDate || '').localeCompare(a.paymentTimestamp || a.paymentDate || ''));
}

function getPaymentsForYear(all: Payment[], customer: Customer, year: number) {
  const name = customer.fullName?.toLowerCase() ?? '';
  return all.filter(p => {
    if (p.fullName?.toLowerCase() !== name) return false;
    const ts = p.paymentTimestamp || (p.paymentDate ? p.paymentDate + 'T00:00:00' : null);
    if (!ts) return false;
    return new Date(ts).getFullYear() === year;
  }).sort((a, b) => (b.paymentTimestamp || b.paymentDate || '').localeCompare(a.paymentTimestamp || a.paymentDate || ''));
}

function buildReportHtml(customer: Customer, payments: Payment[], periodLabel: string, logoSrc: string) {
  const cashTotal = payments.filter(p => p.paymentType !== 'Credit Applied').reduce((s, p) => s + (p.amountPaid ?? 0), 0);
  const creditTotal = payments.filter(p => p.paymentType === 'Credit Applied').reduce((s, p) => s + (p.amountPaid ?? 0), 0);
  const generatedAt = new Date().toLocaleString('en-GH', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  const rows = payments.map((p, i) => {
    const isCreditApplied = p.paymentType === 'Credit Applied';
    return `
    <tr style="border-bottom:1px solid #e8eaf0;${i % 2 === 1 ? 'background:#f9fafc;' : ''}${isCreditApplied ? 'color:#0d9488;' : ''}">
      <td style="padding:7px 10px;font-size:11px;color:#666;text-align:center;">${i + 1}</td>
      <td style="padding:7px 10px;font-size:11px;font-family:monospace;color:${isCreditApplied ? '#0d9488' : '#1e3a8a'};font-weight:600;">${p.receiptNumber || '—'}</td>
      <td style="padding:7px 10px;font-size:11px;">${customer.fullName}</td>
      <td style="padding:7px 10px;font-size:11px;">${customer.location || '—'}</td>
      <td style="padding:7px 10px;font-size:11px;">${formatDate(p.paymentTimestamp, p.paymentDate)}${p.paymentTimestamp ? ', ' + formatTime(p.paymentTimestamp) : ''}</td>
      <td style="padding:7px 10px;font-size:11px;">${p.paymentType || '—'}${isCreditApplied ? ' <span style="background:#ccfbf1;color:#0d9488;padding:1px 5px;border-radius:3px;font-size:9px;font-weight:700;">CREDIT</span>' : ''}</td>
      <td style="padding:7px 10px;font-size:11px;">${p.paymentMethod || '—'}</td>
      <td style="padding:7px 10px;font-size:11px;text-align:right;font-weight:700;color:${isCreditApplied ? '#0d9488' : '#1e3a8a'};">${isCreditApplied ? '−' : ''}${formatAmt(p.amountPaid ?? 0)}</td>
    </tr>`;
  }).join('');

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/>
<title>Payment Records – ${customer.fullName} – ${periodLabel}</title>
<style>
  ${printBaseStyle()}
  table { border-collapse: collapse; }
</style></head>
<body>
  <div class="watermark">WATSAN</div>
  ${printBanner(logoSrc)}

  <!-- Title bar -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:10px;">
    <tr>
      <td>
        <div style="font-size:15px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1.5px;">Payment Records</div>
        <div style="font-size:9px;color:#999;margin-top:3px;">Period: ${periodLabel}</div>
      </td>
      <td align="right" style="font-size:9px;color:#999;line-height:1.8;">
        <div>${payments.length} record${payments.length !== 1 ? 's' : ''}</div>
        <div>Generated: ${generatedAt}</div>
      </td>
    </tr>
  </table>

  <!-- Summary boxes -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px;border:1px solid #dde3f0;border-radius:6px;overflow:hidden;">
    <tr>
      <td width="35%" style="padding:14px 18px;border-right:1px solid #dde3f0;vertical-align:middle;">
        <div style="font-size:28px;font-weight:900;color:#1e3a8a;line-height:1;">${payments.length}</div>
        <div style="font-size:10px;color:#888;margin-top:4px;">Total Transactions</div>
      </td>
      <td width="65%" style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:14px 20px;vertical-align:middle;text-align:right;">
        <div style="font-size:10px;color:#a8bce0;letter-spacing:0.5px;text-transform:uppercase;">Cash Collected</div>
        <div style="font-size:26px;font-weight:900;color:#fff;margin-top:3px;letter-spacing:0.5px;">GHC ${formatAmt(cashTotal)}</div>
        ${creditTotal > 0 ? `<div style="font-size:10px;color:#5eead4;margin-top:4px;">Credit Applied: GHC ${formatAmt(creditTotal)}</div>` : ''}
      </td>
    </tr>
  </table>

  <!-- Transactions table -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:6px;">
    <thead>
      <tr>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:center;font-size:10px;font-weight:700;width:28px;">#</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:10px;font-weight:700;">Receipt No.</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:10px;font-weight:700;">Customer</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:10px;font-weight:700;">Location</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:10px;font-weight:700;">Date &amp; Time</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:10px;font-weight:700;">Type</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:left;font-size:10px;font-weight:700;">Method</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 8px;text-align:right;font-size:10px;font-weight:700;">Amount (GHC)</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="7" style="background:#f0f3fa;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:9px 10px;font-size:11px;font-weight:800;text-align:right;color:#1e3a8a;letter-spacing:0.5px;border-top:2px solid #1e3a8a;">CASH TOTAL</td>
        <td style="background:#f0f3fa;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:9px 10px;font-size:12px;font-weight:900;text-align:right;color:#1e3a8a;border-top:2px solid #1e3a8a;">GHC ${formatAmt(cashTotal)}</td>
      </tr>
    </tfoot>
  </table>

  <div style="border-top:1px solid #e5e7eb;padding-top:10px;margin-top:24px;text-align:center;font-size:9.5px;color:#aaa;line-height:1.8;">
    <p>This is an official document from Tsrukpe-Tota Water &amp; Sanitation (WATSAN).</p>
    <p>&copy; ${new Date().getFullYear()} All rights reserved.</p>
  </div>
</body></html>`;
}

export default function CustomerHistoryPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [printing, setPrinting] = useState<'year' | number | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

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
        return c.fullName?.toLowerCase().includes(q) || c.meterNumber?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || c.phoneNumber?.includes(q) || (c as any).areaCode?.toLowerCase().includes(q);
      })
    : [];

  const yearPayments = selectedCustomer ? getPaymentsForYear(allPayments, selectedCustomer, calendarYear) : [];
  const isCredit = (p: Payment) => p.paymentType === 'Credit Applied';
  const yearCashTotal = yearPayments.filter(p => !isCredit(p)).reduce((s, p) => s + (p.amountPaid ?? 0), 0);
  const customerCredit = selectedCustomer?.creditBalance ?? 0;

  const printMonth = async (monthIndex: number) => {
    if (!selectedCustomer) return;
    const payments = getPaymentsForMonth(allPayments, selectedCustomer, calendarYear, monthIndex);
    if (payments.length === 0) { toast.error(`No transactions in ${MONTH_NAMES[monthIndex]} ${calendarYear}.`); return; }
    setPrinting(monthIndex);
    const logoSrc = await getLogoBase64();
    openPrintWindow(buildReportHtml(selectedCustomer, payments, `${MONTH_NAMES[monthIndex]} ${calendarYear}`, logoSrc), 820, 1000);
    setPrinting(null);
  };

  const printYear = async () => {
    if (!selectedCustomer || yearPayments.length === 0) { toast.error('No transactions found.'); return; }
    setPrinting('year');
    const logoSrc = await getLogoBase64();
    openPrintWindow(buildReportHtml(selectedCustomer, yearPayments, `Full Year ${calendarYear}`, logoSrc), 820, 1000);
    setPrinting(null);
  };

  // Active months in this year (months that have payments OR are not future)
  const visibleMonths = MONTH_NAMES.map((name, idx) => {
    const isFuture = calendarYear === currentYear && idx > currentMonth;
    const payments = selectedCustomer ? getPaymentsForMonth(allPayments, selectedCustomer, calendarYear, idx) : [];
    const total = payments.filter(p => p.paymentType !== 'Credit Applied').reduce((s, p) => s + (p.amountPaid ?? 0), 0);
    return { name, idx, payments, total, isFuture };
  }).filter(m => !m.isFuture);

  return (
    <div className="min-h-screen bg-muted py-6 px-4" style={{ backgroundImage: "linear-gradient(rgba(241,245,252,0.85), rgba(241,245,252,0.9)), url('https://images.fillout.com/650474/6zxgdaf1kb/generated-images/9JiCjUmGQmV4aZAPzKJWPk/img_-rezG6M8ymoLqGxz.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      <div className="max-w-lg mx-auto">

        {/* Page title */}
        <div className="mb-5">
          <h2 className="text-xl font-bold text-foreground">Account Statement</h2>
          <p className="text-muted-foreground text-xs mt-0.5">Water payment history per customer</p>
        </div>

        {/* Search */}
        <div ref={searchRef} className="relative mb-5">
          {selectedCustomer ? (
            <div className="flex items-center justify-between gap-3 bg-card border border-border rounded-2xl px-4 py-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                  <User size={16} className="text-primary-foreground" />
                </div>
                <div>
                  <p className="font-bold text-foreground text-sm leading-tight">{selectedCustomer.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {[selectedCustomer.meterNumber && `Meter: ${selectedCustomer.meterNumber}`, selectedCustomer.location].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </div>
              <button onClick={() => { setSelectedCustomer(null); setSearchQuery(''); }} className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                <X size={14} />
              </button>
            </div>
          ) : (
            <>
              <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground z-10" />
              <Input
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                onFocus={() => setShowDropdown(true)}
                placeholder={dataLoading ? 'Loading...' : 'Search by name, area code, meter or phone…'}
                className="pl-10 h-11 rounded-2xl bg-card border-border shadow-sm"
                disabled={dataLoading}
              />
              {showDropdown && searchQuery.trim().length > 0 && (
                <div className="absolute z-50 top-full mt-1.5 w-full bg-card border border-border rounded-2xl shadow-lg overflow-hidden">
                  {filteredCustomers.length === 0 ? (
                    <div className="px-4 py-4 text-sm text-muted-foreground text-center">No customer found</div>
                  ) : (
                    <ul className="max-h-60 overflow-y-auto divide-y divide-border">
                      {filteredCustomers.map(c => (
                        <li key={c.id}>
                          <button type="button" onClick={() => { setSelectedCustomer(c); setSearchQuery(''); setShowDropdown(false); }} className="w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <User size={13} className="text-primary" />
                            </div>
                            <div>
                              <p className="font-semibold text-sm text-foreground">{c.fullName}</p>
                              <p className="text-xs text-muted-foreground">{[c.meterNumber && `Meter: ${c.meterNumber}`, c.location].filter(Boolean).join(' · ')}</p>
                            </div>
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

        {!selectedCustomer ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center shadow-sm">
            <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <CreditCard size={24} className="text-primary" />
            </div>
            <p className="font-semibold text-foreground">No account selected</p>
            <p className="text-sm text-muted-foreground mt-1">Search for a customer to view their payment statement</p>
          </div>
        ) : (
          <>
            {/* Account card — MoMo style */}
            <div className="bg-primary rounded-2xl p-5 mb-5 shadow-md relative overflow-hidden">
              {/* decorative circles */}
              <div className="absolute -top-6 -right-6 w-28 h-28 rounded-full bg-primary-foreground/5" />
              <div className="absolute -bottom-8 -right-2 w-36 h-36 rounded-full bg-primary-foreground/5" />

              <p className="text-primary-foreground/70 text-xs font-medium uppercase tracking-widest mb-1">Account Holder</p>
              <p className="text-primary-foreground text-lg font-bold leading-tight mb-3">{selectedCustomer.fullName}</p>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-primary-foreground/80 text-xs mb-4">
                {selectedCustomer.phoneNumber && <span className="flex items-center gap-1"><Phone size={10} />{selectedCustomer.phoneNumber}</span>}
                {selectedCustomer.location && <span className="flex items-center gap-1"><MapPin size={10} />{selectedCustomer.location}</span>}
                {selectedCustomer.meterNumber && <span className="flex items-center gap-1"><Zap size={10} />{selectedCustomer.meterNumber}</span>}
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <p className="text-primary-foreground/60 text-[10px] uppercase tracking-widest">Cash Paid {calendarYear}</p>
                  <p className="text-primary-foreground text-2xl font-black tracking-tight">GHC {formatAmt(yearCashTotal)}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${selectedCustomer.status === 'Active' ? 'bg-green-400/20 text-green-200' : 'bg-destructive/30 text-red-200'}`}>
                    {selectedCustomer.status}
                  </span>
                  {customerCredit > 0 && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-teal-400/20 text-teal-200">
                      Credit: GHC {formatAmt(customerCredit)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Year navigator */}
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => setCalendarYear(y => y - 1)}
                className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronLeft size={16} /> Prev
              </button>
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-primary" />
                <span className="font-bold text-foreground text-sm">{calendarYear}</span>
                <span className="text-xs text-muted-foreground">· {yearPayments.length} transactions</span>
              </div>
              <button
                onClick={() => setCalendarYear(y => y + 1)}
                disabled={calendarYear >= currentYear}
                className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>

            {/* Print year button */}
            <button
              onClick={printYear}
              disabled={!!printing || yearPayments.length === 0}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 mb-5 rounded-2xl border-2 border-primary text-primary font-semibold text-sm hover:bg-primary hover:text-primary-foreground transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {printing === 'year' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              Download Full Year Statement — {calendarYear}
            </button>

            {/* Statement card */}
            <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-6">
              {/* Statement header */}
              <div className="px-4 py-3 bg-muted/50 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp size={14} className="text-primary" />
                  <span className="text-xs font-semibold text-foreground uppercase tracking-wide">Monthly Transactions</span>
                </div>
                <span className="text-xs text-muted-foreground">Tap month to print</span>
              </div>

              {visibleMonths.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground text-sm">No transactions this year</div>
              ) : (
                <div>
                  {visibleMonths.map(({ name, idx, payments, total }, rowIdx) => {
                    const isCurrentMonth = calendarYear === currentYear && idx === currentMonth;
                    const isPrinting = printing === idx;
                    const hasPayments = payments.length > 0;

                    return (
                      <div key={idx}>
                        {rowIdx > 0 && <div className="border-t border-border/60" />}
                        <button
                          onClick={() => hasPayments && printMonth(idx)}
                          disabled={!!printing || !hasPayments}
                          className={`w-full flex items-center px-4 py-3.5 transition-colors text-left gap-3
                            ${hasPayments ? 'hover:bg-muted/40 cursor-pointer' : 'cursor-default opacity-50'}
                            ${printing !== null && !isPrinting ? 'opacity-30' : ''}
                          `}
                        >
                          {/* Month + current indicator */}
                          <div className="flex flex-col items-center justify-center w-10 flex-shrink-0">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                              {name.slice(0, 3)}
                            </span>
                            {isCurrentMonth && <span className="mt-0.5 w-1 h-1 rounded-full bg-primary" />}
                          </div>

                          {/* Divider */}
                          <div className="w-px h-8 bg-border flex-shrink-0" />

                          {/* Transaction info */}
                          <div className="flex-1 min-w-0">
                            {hasPayments ? (
                              <>
                                <p className="text-sm font-semibold text-foreground">{name} {calendarYear}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <Hash size={9} /> {payments.length} transaction{payments.length !== 1 ? 's' : ''}
                                  </span>
                                </div>
                              </>
                            ) : (
                              <p className="text-sm text-muted-foreground">{name} {calendarYear}</p>
                            )}
                          </div>

                          {/* Amount + print icon */}
                          <div className="flex items-center gap-3 flex-shrink-0">
                            {hasPayments && (
                              <div className="text-right">
                                <p className="text-sm font-bold text-primary">GHC {formatAmt(total)}</p>
                                <p className="text-[10px] text-muted-foreground">credited</p>
                              </div>
                            )}
                            <div className="w-7 h-7 flex items-center justify-center rounded-full bg-muted flex-shrink-0">
                              {isPrinting
                                ? <Loader2 size={12} className="animate-spin text-primary" />
                                : <Printer size={12} className={hasPayments ? 'text-primary' : 'text-muted-foreground'} />
                              }
                            </div>
                          </div>
                        </button>

                        {/* Inline transactions for months with payments */}
                        {hasPayments && (
                          <div className="bg-muted/20 border-t border-border/40">
                            {payments.map((p, pi) => (
                              <div key={p.id} className={`flex items-center gap-3 px-4 py-2.5 ${pi < payments.length - 1 ? 'border-b border-border/30' : ''}`}>
                                <div className="w-10 flex-shrink-0 text-center">
                                  <p className="text-[10px] font-bold text-muted-foreground">{formatDate(p.paymentTimestamp, p.paymentDate).slice(0, 6)}</p>
                                  <p className="text-[9px] text-muted-foreground/60">{formatTime(p.paymentTimestamp)}</p>
                                </div>
                                <div className="w-px h-7 bg-border/50 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-foreground truncate">
                                    {p.paymentType || 'Water Bill Payment'}
                                    {p.paymentType === 'Credit Applied' && (
                                      <span className="ml-1.5 inline-block text-[9px] font-bold bg-teal-100 text-teal-700 px-1.5 py-0.5 rounded">CREDIT</span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {[p.receiptNumber && `Ref: ${p.receiptNumber}`, p.paymentMethod].filter(Boolean).join(' · ')}
                                  </p>
                                </div>
                                <div className="flex-shrink-0 text-right">
                                  {p.paymentType === 'Credit Applied' ? (
                                    <>
                                      <p className="text-sm font-bold text-teal-600">−{formatAmt(p.amountPaid ?? 0)}</p>
                                      <p className="text-[9px] text-teal-500 font-medium">credit</p>
                                    </>
                                  ) : (
                                    <p className="text-sm font-bold text-primary">+{formatAmt(p.amountPaid ?? 0)}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                            {/* Month subtotal */}
                            <div className="flex items-center justify-between px-4 py-2 bg-muted/40 border-t border-border/40">
                              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">{name} Total</span>
                              <span className="text-xs font-bold text-foreground">GHC {formatAmt(total)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Year footer summary */}
              {yearPayments.length > 0 && (
                <div className="border-t-2 border-border px-4 py-4 bg-muted/30 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-foreground uppercase tracking-wide">{calendarYear} Grand Total</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{yearPayments.length} total transactions</p>
                  </div>
                  <p className="text-lg font-black text-primary">GHC {formatAmt(yearCashTotal)}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
