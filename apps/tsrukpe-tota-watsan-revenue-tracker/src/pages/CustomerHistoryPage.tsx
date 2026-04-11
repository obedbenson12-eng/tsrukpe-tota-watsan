import { useState, useRef, useEffect } from 'react';
import { getPayments, getCustomers, GetCustomersOutputType, GetPaymentsOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import {
  Search, User, Phone, MapPin, Zap,
  Calendar, CheckCircle, Clock, X, Printer, Loader2, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { getLogoBase64, printBanner, printBaseStyle, openPrintWindow } from '@/utils/printUtils';

type Customer = GetCustomersOutputType['customers'][0];
type Payment = GetPaymentsOutputType['payments'][0];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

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

function getPaymentsForMonth(allPayments: Payment[], customer: Customer, year: number, month: number) {
  const name = customer.fullName?.toLowerCase() ?? '';
  return allPayments.filter(p => {
    if (p.fullName?.toLowerCase() !== name) return false;
    const ts = p.paymentTimestamp || (p.paymentDate ? p.paymentDate + 'T00:00:00' : null);
    if (!ts) return false;
    const d = new Date(ts);
    return d.getFullYear() === year && d.getMonth() === month;
  });
}

export default function CustomerHistoryPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [printing, setPrinting] = useState<number | null>(null); // month index 0-11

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
        return c.fullName?.toLowerCase().includes(q) || c.meterNumber?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || c.phoneNumber?.includes(q);
      })
    : [];

  // Payments for currently selected month (on-screen preview)
  const previewPayments = selectedCustomer
    ? [...getPaymentsForMonth(allPayments, selectedCustomer, calendarYear, selectedMonth)]
        .sort((a, b) => (b.paymentTimestamp || b.paymentDate || '').localeCompare(a.paymentTimestamp || a.paymentDate || ''))
    : [];
  const previewTotal = previewPayments.reduce((s, p) => s + (p.amountPaid ?? 0), 0);

  const buildAndPrint = async (monthIndex: number) => {
    if (!selectedCustomer) { toast.error('Please select a customer first.'); return; }
    const payments = [...getPaymentsForMonth(allPayments, selectedCustomer, calendarYear, monthIndex)]
      .sort((a, b) => (b.paymentTimestamp || b.paymentDate || '').localeCompare(a.paymentTimestamp || a.paymentDate || ''));

    const monthLabel = `${MONTH_NAMES[monthIndex]} ${calendarYear}`;

    if (payments.length === 0) {
      toast.error(`No payments found for ${selectedCustomer.fullName} in ${monthLabel}.`);
      return;
    }

    setPrinting(monthIndex);
    const logoSrc = await getLogoBase64();
    const total = payments.reduce((s, p) => s + (p.amountPaid ?? 0), 0);
    const generatedAt = new Date().toLocaleString('en-GH', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });

    const rows = payments.map((p, i) => `
      <tr style="border-bottom:1px solid #e8eaf0;">
        <td style="padding:7px 10px;font-size:11px;color:#666;">${i + 1}</td>
        <td style="padding:7px 10px;font-size:11px;font-family:monospace;">${p.receiptNumber || '—'}</td>
        <td style="padding:7px 10px;font-size:11px;">${formatDateTime(p.paymentTimestamp ?? undefined, p.paymentDate ?? undefined)}</td>
        <td style="padding:7px 10px;font-size:11px;">${p.paymentType || '—'}</td>
        <td style="padding:7px 10px;font-size:11px;">${p.paymentMethod || '—'}</td>
        <td style="padding:7px 10px;font-size:11px;text-align:right;font-weight:700;color:#1e3a8a;">${(p.amountPaid ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2 })}</td>
      </tr>`).join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Payment History – ${selectedCustomer.fullName} – ${monthLabel}</title>
  <style>${printBaseStyle()}</style>
</head>
<body>
  <div class="watermark">WATSAN</div>
  ${printBanner(logoSrc)}

  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px;">
    <tr>
      <td><div style="font-size:16px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1px;">Payment History Report</div></td>
      <td align="right" style="font-size:10px;color:#888;line-height:1.7;">
        <div>Month: ${monthLabel}</div>
        <div>Generated: ${generatedAt}</div>
      </td>
    </tr>
  </table>

  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
    <tr>
      <td style="background:#f4f6fb;border-radius:6px;padding:12px 14px;">
        <div style="font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#1e3a8a;margin-bottom:8px;">Customer Details</div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="font-size:14px;font-weight:700;padding-bottom:6px;" colspan="4">${selectedCustomer.fullName}</td></tr>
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

  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;border-collapse:separate;border-spacing:12px 0;">
    <tr>
      <td width="30%" style="background:#f4f6fb;border-radius:6px;padding:12px 14px;text-align:center;">
        <div style="font-size:22px;font-weight:900;color:#111;">${payments.length}</div>
        <div style="font-size:10px;color:#888;margin-top:2px;">Total Transactions</div>
      </td>
      <td width="70%" style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;border-radius:6px;padding:12px 18px;text-align:right;">
        <div style="font-size:10px;color:#cdd5f0;">Total Amount Paid · ${monthLabel}</div>
        <div style="font-size:22px;font-weight:900;color:#fff;margin-top:2px;">GHC ${total.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</div>
      </td>
    </tr>
  </table>

  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:18px;">
    <thead>
      <tr>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">#</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Receipt No.</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Date &amp; Time</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Type</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 10px;text-align:left;font-size:10px;font-weight:600;">Method</th>
        <th style="background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#fff;padding:8px 10px;text-align:right;font-size:10px;font-weight:600;">Amount (GHC)</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
      <tr>
        <td colspan="5" style="background:#f4f6fb;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:8px 10px;font-size:12px;font-weight:700;text-align:right;">TOTAL</td>
        <td style="background:#f4f6fb;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:8px 10px;font-size:12px;font-weight:900;text-align:right;color:#1e3a8a;">GHC ${total.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</td>
      </tr>
    </tbody>
  </table>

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

  <div style="border-top:1px solid #e5e7eb;padding-top:10px;text-align:center;font-size:9.5px;color:#aaa;line-height:1.7;">
    <p>This is an official document from Tsrukpe-Tota Water &amp; Sanitation (WATSAN).</p>
    <p>&copy; ${new Date().getFullYear()} All rights reserved.</p>
  </div>
</body>
</html>`;

    openPrintWindow(html, 820, 1000);
    setPrinting(null);
  };

  const handleMonthClick = (monthIndex: number) => {
    setSelectedMonth(monthIndex);
    buildAndPrint(monthIndex);
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Customer Payment History</h2>
          <p className="text-muted-foreground text-sm mt-1">Search a customer, then tap a month to generate &amp; print that report</p>
        </div>

        {/* Customer search */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-5">
          <div ref={searchRef} className="relative">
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
        </div>

        {!selectedCustomer ? (
          <div className="bg-card rounded-2xl border border-border p-14 text-center">
            <Calendar size={40} className="text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold text-foreground">Select a Customer</p>
            <p className="text-sm text-muted-foreground mt-1">Search by name, meter number, or phone to load their payment history</p>
          </div>
        ) : (
          <>
            {/* Customer info */}
            <div className="bg-card rounded-2xl border border-border p-5 mb-5 shadow-sm">
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <span className="flex items-center gap-1.5 font-bold text-foreground text-base">
                  <User size={15} className="text-primary" /> {selectedCustomer.fullName}
                </span>
                {selectedCustomer.phoneNumber && (
                  <span className="flex items-center gap-1 text-muted-foreground"><Phone size={12} /> {selectedCustomer.phoneNumber}</span>
                )}
                {selectedCustomer.location && (
                  <span className="flex items-center gap-1 text-muted-foreground"><MapPin size={12} /> {selectedCustomer.location}</span>
                )}
                {selectedCustomer.meterNumber && (
                  <span className="flex items-center gap-1 text-muted-foreground"><Zap size={12} /> {selectedCustomer.meterNumber}</span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-1.5">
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

            {/* Monthly Calendar */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-5">
              {/* Year navigator */}
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => setCalendarYear(y => y - 1)}
                  className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="text-center">
                  <p className="text-lg font-bold text-foreground">{calendarYear}</p>
                  <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
                    <Printer size={11} /> Tap a month to print report
                  </p>
                </div>
                <button
                  onClick={() => setCalendarYear(y => y + 1)}
                  disabled={calendarYear >= currentYear}
                  className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* Month grid */}
              <div className="grid grid-cols-4 gap-2">
                {MONTH_SHORT.map((name, idx) => {
                  const count = getPaymentsForMonth(allPayments, selectedCustomer, calendarYear, idx).length;
                  const isFuture = calendarYear === currentYear && idx > currentMonth;
                  const isSelected = selectedMonth === idx && calendarYear === calendarYear;
                  const isToday = calendarYear === currentYear && idx === currentMonth;
                  const isPrinting = printing === idx;

                  return (
                    <button
                      key={idx}
                      onClick={() => !isFuture && handleMonthClick(idx)}
                      disabled={isFuture || !!printing}
                      className={`relative flex flex-col items-center justify-center gap-0.5 py-3 px-1 rounded-xl border-2 transition-all
                        ${isFuture
                          ? 'border-border bg-muted/30 text-muted-foreground/40 cursor-not-allowed'
                          : isSelected
                            ? 'border-primary bg-primary text-primary-foreground shadow-md'
                            : isToday
                              ? 'border-primary/50 bg-primary/5 text-foreground'
                              : count > 0
                                ? 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-primary/5 cursor-pointer'
                                : 'border-border bg-muted/30 text-muted-foreground hover:border-primary/30 hover:bg-primary/5 cursor-pointer'
                        }
                        ${printing !== null && !isPrinting ? 'opacity-50' : ''}
                      `}
                    >
                      {isPrinting ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <span className="font-bold text-sm">{name}</span>
                      )}
                      {!isPrinting && (
                        <span className={`text-[10px] font-medium ${isSelected ? 'text-primary-foreground/80' : count > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                          {count > 0 ? `${count} pmt${count !== 1 ? 's' : ''}` : '—'}
                        </span>
                      )}
                      {isToday && !isSelected && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-primary rounded-full" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* On-screen preview for selected month */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="font-semibold text-foreground text-sm">
                  {MONTH_NAMES[selectedMonth]} {calendarYear}
                </p>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{previewPayments.length} payment{previewPayments.length !== 1 ? 's' : ''}</span>
                  <span className="text-sm font-bold text-primary">GHC {previewTotal.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>

              {previewPayments.length === 0 ? (
                <div className="bg-card rounded-2xl border border-border p-10 text-center">
                  <Clock size={32} className="text-muted-foreground mx-auto mb-2" />
                  <p className="font-semibold text-foreground">No payments</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    No payments recorded for {selectedCustomer.fullName} in {MONTH_NAMES[selectedMonth]} {calendarYear}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {previewPayments.map((p, i) => (
                    <div key={p.id} className="bg-card rounded-2xl border border-border p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                              #{p.receiptNumber || `PMT-${String(i + 1).padStart(3, '0')}`}
                            </span>
                            {p.paymentType && <span className="text-xs text-muted-foreground">{p.paymentType}</span>}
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
          </>
        )}
      </div>
    </div>
  );
}
