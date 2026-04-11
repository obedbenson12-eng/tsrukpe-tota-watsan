import { useState, useRef, useEffect } from 'react';
import { getPayments, getCustomers, GetCustomersOutputType, GetPaymentsOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import {
  Search, User, Phone, MapPin, Zap,
  Calendar, CheckCircle, Clock, X, Printer, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { getLogoBase64, printBanner, printBaseStyle, openPrintWindow } from '@/utils/printUtils';

type Customer = GetCustomersOutputType['customers'][0];
type Payment = GetPaymentsOutputType['payments'][0];

const PERIODS = [
  { label: '1 Month',  value: '1m',  months: 1 },
  { label: '2 Months', value: '2m',  months: 2 },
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

function getPaymentsForPeriod(allPayments: Payment[], customer: Customer, months: number) {
  const name = customer.fullName?.toLowerCase() ?? '';
  const all = allPayments.filter(p => p.fullName?.toLowerCase() === name);
  if (months === 0) return all;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - months);
  return all.filter(p => {
    const ts = p.paymentTimestamp || (p.paymentDate ? p.paymentDate + 'T00:00:00' : null);
    if (!ts) return false;
    return new Date(ts) >= cutoff;
  });
}

export default function CustomerHistoryPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [activePeriod, setActivePeriod] = useState('1y');
  const [printing, setPrinting] = useState<string | null>(null);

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

  const currentPeriod = PERIODS.find(p => p.value === activePeriod)!;
  const sortedPayments = selectedCustomer
    ? [...getPaymentsForPeriod(allPayments, selectedCustomer, currentPeriod.months)]
        .sort((a, b) => (b.paymentTimestamp || b.paymentDate || '').localeCompare(a.paymentTimestamp || a.paymentDate || ''))
    : [];
  const totalPaid = sortedPayments.reduce((s, p) => s + (p.amountPaid ?? 0), 0);

  const buildAndPrint = async (periodValue: string) => {
    if (!selectedCustomer) { toast.error('Please select a customer first.'); return; }
    const sel = PERIODS.find(p => p.value === periodValue)!;
    const payments = [...getPaymentsForPeriod(allPayments, selectedCustomer, sel.months)]
      .sort((a, b) => (b.paymentTimestamp || b.paymentDate || '').localeCompare(a.paymentTimestamp || a.paymentDate || ''));

    if (payments.length === 0) {
      toast.error(`No payments found for ${selectedCustomer.fullName} in the ${sel.label} period.`);
      return;
    }

    setPrinting(periodValue);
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
  <title>Payment History – ${selectedCustomer.fullName} – ${sel.label}</title>
  <style>${printBaseStyle()}</style>
</head>
<body>
  <div class="watermark">WATSAN</div>
  ${printBanner(logoSrc)}

  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px;">
    <tr>
      <td><div style="font-size:16px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1px;">Payment History Report</div></td>
      <td align="right" style="font-size:10px;color:#888;line-height:1.7;">
        <div>Period: ${sel.label}</div>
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
        <div style="font-size:10px;color:#cdd5f0;">Total Amount Paid · ${sel.label}</div>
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

  const handlePeriodClick = (periodValue: string) => {
    setActivePeriod(periodValue);
    buildAndPrint(periodValue);
  };

  return (
    <div className="min-h-screen bg-muted py-8 px-4">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Customer Payment History</h2>
          <p className="text-muted-foreground text-sm mt-1">Search a customer, then tap a period to generate & print that report</p>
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

        {/* Period report buttons */}
        {!selectedCustomer ? (
          <div className="bg-card rounded-2xl border border-border p-14 text-center">
            <User size={40} className="text-muted-foreground mx-auto mb-3" />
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

            {/* Period print buttons */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm mb-5">
              <p className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                <Printer size={15} className="text-primary" /> Select Period to Print Report
              </p>
              <p className="text-xs text-muted-foreground mb-4">Tap any period below — the report will open as a printable popup instantly</p>
              <div className="grid grid-cols-3 gap-3">
                {PERIODS.map(p => {
                  const count = getPaymentsForPeriod(allPayments, selectedCustomer, p.months).length;
                  const isActive = activePeriod === p.value;
                  const isPrinting = printing === p.value;
                  return (
                    <button
                      key={p.value}
                      onClick={() => handlePeriodClick(p.value)}
                      disabled={!!printing}
                      className={`relative flex flex-col items-center justify-center gap-1 p-4 rounded-xl border-2 transition-all font-medium text-sm
                        ${isActive
                          ? 'border-primary bg-primary text-primary-foreground shadow-md'
                          : 'border-border bg-muted/50 text-foreground hover:border-primary/50 hover:bg-primary/5'
                        }
                        ${printing && !isPrinting ? 'opacity-50' : ''}
                      `}
                    >
                      {isPrinting ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <Printer size={18} className={isActive ? 'text-primary-foreground' : 'text-primary'} />
                      )}
                      <span className="font-bold">{p.label}</span>
                      <span className={`text-xs ${isActive ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                        {count} payment{count !== 1 ? 's' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* On-screen payment list for active period */}
            <div>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm">
                  <p className="text-2xl font-bold text-foreground">{sortedPayments.length}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Payments</p>
                </div>
                <div className="bg-card rounded-xl border border-border p-4 text-center shadow-sm col-span-2">
                  <p className="text-xl font-bold text-primary">GHC {totalPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Total Paid · {currentPeriod.label}</p>
                </div>
              </div>

              {sortedPayments.length === 0 ? (
                <div className="bg-card rounded-2xl border border-border p-10 text-center">
                  <Clock size={32} className="text-muted-foreground mx-auto mb-2" />
                  <p className="font-semibold text-foreground">No payments found</p>
                  <p className="text-sm text-muted-foreground mt-1">No payments for {selectedCustomer.fullName} in the {currentPeriod.label.toLowerCase()} period</p>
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
