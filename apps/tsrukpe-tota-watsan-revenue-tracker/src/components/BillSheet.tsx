import { useRef } from 'react';
import { Dialog, DialogContent } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Printer, Download, X } from 'lucide-react';

const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';
const RATE = 5;
const METER_FEE = 2;

export interface BillSheetData {
  readingId?: string;
  customerName: string;
  meterNumber?: string;
  location?: string;
  readingMonth?: string;
  previousReading: number;
  currentReading: number;
  unitsConsumed: number;
  amountDue: number;
  recordedBy?: string;
  notes?: string;
  generatedAt?: string;
  oldDebtTotal?: number;
  isOldDebt?: boolean;
  previousBalance?: number;
  reconnectionFee?: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  data: BillSheetData | null;
}

function formatMonth(d?: string) {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  if (isNaN(date.getTime())) return d;
  const month = date.toLocaleDateString('en-GH', { month: 'long' });
  const year = date.getFullYear();
  return `25th ${month}, ${year}`;
}

async function toBase64(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

function buildPrintHtml(data: BillSheetData, logoSrc: string): string {
  const meterRow = data.meterNumber
    ? `<tr><td style="color:#666;padding:3px 0;font-size:14px;">Meter No.</td><td style="font-weight:600;text-align:right;padding:3px 0;font-size:14px;">${data.meterNumber}</td></tr>`
    : '';
  const locationRow = data.location
    ? `<tr><td style="color:#666;padding:3px 0;font-size:14px;">Location</td><td style="font-weight:600;text-align:right;padding:3px 0;font-size:14px;">${data.location}</td></tr>`
    : '';
  const recordedRow = data.recordedBy
    ? `<tr><td style="color:#666;padding:3px 0;font-size:14px;">Recorded By</td><td style="font-weight:600;text-align:right;padding:3px 0;font-size:14px;">${data.recordedBy}</td></tr>`
    : '';
  const notesHtml = data.notes
    ? `<div style="background:#fafafa;border:1px solid #e5e7eb;border-radius:6px;padding:10px 14px;font-size:13px;color:#555;margin-bottom:20px;"><strong>Notes:</strong> ${data.notes}</div>`
    : '';

  const isOldDebt = data.isOldDebt ?? false;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>${isOldDebt ? 'Old Debt' : 'Water Bill'} - ${data.customerName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; background: #fff; color: #111; padding: 30px 36px; font-size: 14px; }
    .watermark { color: #1e3a8a; opacity: 0.04; font-size: 100px; font-weight: 900;
      position: fixed; top: 45%; left: 50%; transform: translate(-50%,-50%) rotate(-30deg);
      pointer-events: none; white-space: nowrap; }
    @media print {
      .readings-th, .total-td { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    }
  </style>
</head>
<body>
  <div class="watermark">WATSAN TOTA</div>

  <!-- BANNER HEADER -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-bottom:3px solid #1e3a8a;margin-bottom:18px;">
    <tr>
      <td align="center" style="padding-bottom:16px;">
        <img src="${logoSrc}" width="120" height="120" style="display:block;margin:0 auto;object-fit:contain;" alt="WATSAN Logo"/>
        <div style="font-size:24px;font-weight:900;color:#1e3a8a;margin-top:10px;letter-spacing:0.5px;">Tsrukpe-Tota WATSAN</div>
        <div style="font-size:14px;color:#555;margin-top:4px;">Water &amp; Sanitation &mdash; Revenue Collection</div>
      </td>
    </tr>
  </table>

  <!-- TITLE + REF -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:18px;">
    <tr>
      <td>
        <div style="font-size:22px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1px;">${isOldDebt ? 'Old Debt Record' : 'Water Bill'}</div>
      </td>
      <td align="right" style="font-size:13px;color:#888;line-height:1.7;">
        <div>Ref: ${data.readingId ?? 'N/A'}</div>
      </td>
    </tr>
  </table>

  <!-- INFO BOXES -->
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
    <tr>
      <td width="${isOldDebt ? '100' : '49'}%" valign="top" style="background:#f4f6fb;border-radius:6px;padding:14px 16px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#1e3a8a;margin-bottom:10px;">Customer Details</div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="color:#666;padding:3px 0;font-size:14px;">Name</td><td style="font-weight:600;text-align:right;padding:3px 0;font-size:14px;">${data.customerName}</td></tr>
          ${meterRow}${locationRow}
        </table>
      </td>
      ${isOldDebt ? '' : `<td width="2%"></td>
      <td width="49%" valign="top" style="background:#f4f6fb;border-radius:6px;padding:14px 16px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#1e3a8a;margin-bottom:10px;">Bill Details</div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="color:#666;padding:3px 0;font-size:14px;">Billing Date</td><td style="font-weight:600;text-align:right;padding:3px 0;font-size:14px;">${formatMonth(data.readingMonth)}</td></tr>
          ${recordedRow}
        </table>
      </td>`}
    </tr>
  </table>

  ${isOldDebt ? `
  <!-- OLD DEBT TOTAL BOX -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;">
    <tr>
      <td class="total-td" style="background:#b91c1c;padding:16px 20px;vertical-align:middle;border-radius:6px 0 0 6px;">
        <div style="color:#fff;font-size:16px;">Old Debt Amount</div>
        <div style="color:#fecaca;font-size:12px;margin-top:4px;">From previous manual records</div>
      </td>
      <td class="total-td" style="background:#b91c1c;padding:16px 20px;text-align:right;vertical-align:middle;white-space:nowrap;border-radius:0 6px 6px 0;">
        <span style="color:#fff;font-size:32px;font-weight:900;">GHC ${data.amountDue.toFixed(2)}</span>
      </td>
    </tr>
  </table>
  ` : `
  <!-- READINGS TABLE -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:16px;">
    <thead>
      <tr>
        <th class="readings-th" style="background:#1e3a8a;color:#fff;padding:10px 12px;text-align:center;font-size:13px;font-weight:600;letter-spacing:0.03em;">Previous Reading</th>
        <th class="readings-th" style="background:#1e3a8a;color:#fff;padding:10px 12px;text-align:center;font-size:13px;font-weight:600;letter-spacing:0.03em;">Current Reading</th>
        <th class="readings-th" style="background:#1e3a8a;color:#fff;padding:10px 12px;text-align:center;font-size:13px;font-weight:600;letter-spacing:0.03em;">Units Consumed</th>
        <th class="readings-th" style="background:#1e3a8a;color:#fff;padding:10px 12px;text-align:center;font-size:13px;font-weight:600;letter-spacing:0.03em;">Rate / Unit</th>
        <th class="readings-th" style="background:#1e3a8a;color:#fff;padding:10px 12px;text-align:center;font-size:13px;font-weight:600;letter-spacing:0.03em;">Meter Fee</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding:12px;text-align:center;font-size:15px;border-bottom:1px solid #e8eaf0;">${String(Math.round(data.previousReading)).padStart(4, '0')}</td>
        <td style="padding:12px;text-align:center;font-size:15px;border-bottom:1px solid #e8eaf0;">${String(Math.round(data.currentReading)).padStart(4, '0')}</td>
        <td style="padding:12px;text-align:center;font-size:15px;font-weight:700;color:#1e3a8a;border-bottom:1px solid #e8eaf0;">${Math.round(data.unitsConsumed)}</td>
        <td style="padding:12px;text-align:center;font-size:15px;border-bottom:1px solid #e8eaf0;">GHC ${RATE}.00</td>
        <td style="padding:12px;text-align:center;font-size:15px;border-bottom:1px solid #e8eaf0;">GHC ${METER_FEE}.00</td>
      </tr>
    </tbody>
  </table>

  <!-- TOTAL BOX -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;">
    <tr>
      <td class="total-td" style="background:#1e3a8a;padding:16px 20px;vertical-align:middle;border-radius:6px 0 0 6px;">
        <div style="color:#fff;font-size:16px;">Total Amount Due</div>
        <div style="color:#cdd5f0;font-size:12px;margin-top:4px;">(${Math.round(data.unitsConsumed)} units &times; GHC ${RATE}) + GHC ${METER_FEE} meter fee</div>
      </td>
      <td class="total-td" style="background:#1e3a8a;padding:16px 20px;text-align:right;vertical-align:middle;white-space:nowrap;border-radius:0 6px 6px 0;">
        <span style="color:#fff;font-size:32px;font-weight:900;">GHC ${data.amountDue.toFixed(2)}</span>
      </td>
    </tr>
  </table>
  `}

  ${!isOldDebt && data.reconnectionFee && data.reconnectionFee > 0 ? `
  <!-- RECONNECTION FEE -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;border:1.5px solid #b91c1c;border-radius:6px;overflow:hidden;">
    <tr>
      <td style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fef2f2;padding:14px 18px;">
        <div style="font-size:12px;font-weight:900;color:#b91c1c;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">&#9888; Reconnection Fee Required</div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="font-size:14px;color:#333;padding:4px 0;">Your water supply has been disconnected due to unpaid bills. A reconnection fee is required in addition to settling all outstanding bills.</td>
          </tr>
          <tr>
            <td style="border-top:1px solid #fecaca;padding-top:8px;margin-top:8px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:15px;font-weight:700;color:#b91c1c;padding:5px 0;">Reconnection Fee</td>
                  <td style="font-size:22px;font-weight:900;color:#b91c1c;text-align:right;padding:5px 0;">GHC ${data.reconnectionFee.toFixed(2)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
  ` : ''}

  ${!isOldDebt && data.previousBalance && data.previousBalance > 0 ? `
  <!-- PREVIOUS BALANCE -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;border:1.5px solid #d97706;border-radius:6px;overflow:hidden;">
    <tr>
      <td style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fffbeb;padding:14px 18px;">
        <div style="font-size:12px;font-weight:900;color:#d97706;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">Arrears / Previous Balance</div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="font-size:14px;color:#333;padding:4px 0;">Unpaid balance from previous month(s)</td>
            <td style="font-size:20px;font-weight:900;color:#d97706;text-align:right;padding:4px 0;">GHC ${data.previousBalance.toFixed(2)}</td>
          </tr>
          <tr>
            <td colspan="2" style="border-top:1px solid #fde68a;padding-top:8px;margin-top:8px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:14px;color:#666;padding:3px 0;">Current Month Bill</td>
                  <td style="font-size:14px;font-weight:600;color:#333;text-align:right;padding:3px 0;">GHC ${data.amountDue.toFixed(2)}</td>
                </tr>
                <tr>
                  <td style="font-size:14px;color:#666;padding:3px 0;">Previous Balance</td>
                  <td style="font-size:14px;font-weight:600;color:#d97706;text-align:right;padding:3px 0;">GHC ${data.previousBalance.toFixed(2)}</td>
                </tr>
                ${data.oldDebtTotal && data.oldDebtTotal > 0 ? `<tr>
                  <td style="font-size:14px;color:#666;padding:3px 0;">Old Debt</td>
                  <td style="font-size:14px;font-weight:600;color:#b91c1c;text-align:right;padding:3px 0;">GHC ${data.oldDebtTotal.toFixed(2)}</td>
                </tr>` : ''}
                ${data.reconnectionFee && data.reconnectionFee > 0 ? `<tr>
                  <td style="font-size:14px;color:#666;padding:3px 0;">Reconnection Fee</td>
                  <td style="font-size:14px;font-weight:600;color:#b91c1c;text-align:right;padding:3px 0;">GHC ${data.reconnectionFee.toFixed(2)}</td>
                </tr>` : ''}
                <tr>
                  <td style="font-size:15px;font-weight:700;color:#111;padding:5px 0;border-top:1px solid #fde68a;">Grand Total Owed</td>
                  <td style="font-size:17px;font-weight:900;color:#b91c1c;text-align:right;padding:5px 0;border-top:1px solid #fde68a;">GHC ${(data.amountDue + data.previousBalance + (data.oldDebtTotal ?? 0) + (data.reconnectionFee ?? 0)).toFixed(2)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
  ` : ''}

  ${!data.previousBalance && data.oldDebtTotal && data.oldDebtTotal > 0 ? `
  <!-- OLD DEBT -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;border:1.5px solid #b91c1c;border-radius:6px;overflow:hidden;">
    <tr>
      <td style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fef2f2;padding:14px 18px;">
        <div style="font-size:12px;font-weight:900;color:#b91c1c;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">Outstanding Old Debt</div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="font-size:14px;color:#333;padding:4px 0;">Previous unpaid balance from manual records</td>
            <td style="font-size:20px;font-weight:900;color:#b91c1c;text-align:right;padding:4px 0;">GHC ${data.oldDebtTotal.toFixed(2)}</td>
          </tr>
          <tr>
            <td colspan="2" style="border-top:1px solid #fecaca;padding-top:8px;margin-top:8px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:14px;color:#666;padding:3px 0;">Current Bill</td>
                  <td style="font-size:14px;font-weight:600;color:#333;text-align:right;padding:3px 0;">GHC ${data.amountDue.toFixed(2)}</td>
                </tr>
                <tr>
                  <td style="font-size:14px;color:#666;padding:3px 0;">Old Debt</td>
                  <td style="font-size:14px;font-weight:600;color:#b91c1c;text-align:right;padding:3px 0;">GHC ${data.oldDebtTotal.toFixed(2)}</td>
                </tr>
                ${data.reconnectionFee && data.reconnectionFee > 0 ? `<tr>
                  <td style="font-size:14px;color:#666;padding:3px 0;">Reconnection Fee</td>
                  <td style="font-size:14px;font-weight:600;color:#b91c1c;text-align:right;padding:3px 0;">GHC ${data.reconnectionFee.toFixed(2)}</td>
                </tr>` : ''}
                <tr>
                  <td style="font-size:15px;font-weight:700;color:#111;padding:5px 0;border-top:1px solid #fecaca;">Grand Total</td>
                  <td style="font-size:17px;font-weight:900;color:#b91c1c;text-align:right;padding:5px 0;border-top:1px solid #fecaca;">GHC ${(data.amountDue + data.oldDebtTotal + (data.reconnectionFee ?? 0)).toFixed(2)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
  ` : ''}

  ${notesHtml}

  <!-- IMPORTANT NOTICES -->
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:18px;border:1.5px solid #b45309;border-radius:6px;overflow:hidden;">
    <tr>
      <td style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fffbeb;padding:14px 18px;">
        <div style="font-size:12px;font-weight:900;color:#1e3a8a;text-transform:uppercase;letter-spacing:1px;margin-bottom:10px;padding-bottom:6px;border-bottom:1px solid #d97706;">
          &#9888;&nbsp; Important Notices
        </div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:4px 0;font-size:13px;color:#333;vertical-align:top;width:20px;font-weight:700;">1.</td>
            <td style="padding:4px 0;font-size:13px;color:#333;line-height:1.6;"><b style="color:#1e3a8a;">Payment Due:</b> This bill must be paid within <b>thirty (30) days</b> from the date of issue.</td>
          </tr>
          <tr>
            <td style="padding:4px 0;font-size:13px;color:#333;vertical-align:top;width:20px;font-weight:700;">2.</td>
            <td style="padding:4px 0;font-size:13px;color:#333;line-height:1.6;"><b style="color:#b91c1c;">Late Payment:</b> Failure to pay within the 30-day period may result in <b>temporary disconnection</b> of water supply.</td>
          </tr>
          <tr>
            <td style="padding:4px 0;font-size:13px;color:#333;vertical-align:top;width:20px;font-weight:700;">3.</td>
            <td style="padding:4px 0;font-size:13px;color:#333;line-height:1.6;"><b style="color:#b91c1c;">Reconnection Fee:</b> A reconnection charge of <b>GH&#8373; 50.00</b> applies after disconnection, in addition to settlement of all outstanding bills.</td>
          </tr>
          <tr>
            <td style="padding:4px 0;font-size:13px;color:#333;vertical-align:top;width:20px;font-weight:700;">4.</td>
            <td style="padding:4px 0;font-size:13px;color:#333;line-height:1.6;"><b style="color:#1e3a8a;">Payment Point:</b> Pay at the <b>Tsrukpe-Tota Post Office Square</b>.</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>

  <div style="border-top:1px solid #e5e7eb;padding-top:12px;text-align:center;font-size:12px;color:#aaa;line-height:1.7;">
    <p>Tsrukpe-Tota Water &amp; Sanitation (WATSAN)</p>
    <p>North Dayi District, Volta Region, Ghana</p>
    <p>Tel: +233 591 189 163 &nbsp;|&nbsp; Email: watsancommitteetsrukpetota@gmail.com</p>
  </div>
</body>
</html>`;
}

export default function BillSheet({ open, onClose, data }: Props) {
  const printRef = useRef<HTMLDivElement>(null);
  if (!data) return null;

  const openPrintWindow = async () => {
    const logoSrc = await toBase64(LOGO_URL);
    const win = window.open('', '_blank', 'width=780,height=980');
    if (!win) return;
    win.document.write(buildPrintHtml(data, logoSrc));
    win.document.close();
    setTimeout(() => win.print(), 800);
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto p-0" aria-describedby={undefined}>

        {/* Action bar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-muted/50 rounded-t-lg sticky top-0 z-10">
          <div>
            <h2 className="font-bold text-foreground text-sm">Bill Sheet</h2>
            <p className="text-xs text-muted-foreground">Preview · Print or save as PDF</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={openPrintWindow} className="flex items-center gap-1.5 text-xs">
              <Printer size={13} /> Print
            </Button>
            <Button size="sm" onClick={openPrintWindow} className="flex items-center gap-1.5 text-xs bg-primary text-primary-foreground">
              <Download size={13} /> Download PDF
            </Button>
            <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground ml-1">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Bill preview */}
        <div ref={printRef} style={{ fontFamily: 'Arial, Helvetica, sans-serif', background: '#fff', color: '#111', padding: '28px 28px 24px' }}>

          {/* Banner header */}
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderBottom: '3px solid #1e3a8a', marginBottom: 18 }}>
            <tbody><tr>
              <td style={{ textAlign: 'center', paddingBottom: 16 }}>
                <img src={LOGO_URL} width={120} height={120} style={{ display: 'block', margin: '0 auto', objectFit: 'contain' }} alt="WATSAN Logo" />
                <div style={{ fontSize: 24, fontWeight: 900, color: '#1e3a8a', marginTop: 10, letterSpacing: 0.5 }}>Tsrukpe-Tota WATSAN</div>
                <div style={{ fontSize: 14, color: '#555', marginTop: 4 }}>Water &amp; Sanitation — Revenue Collection</div>
              </td>
            </tr></tbody>
          </table>

          {/* Bill title + ref */}
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ marginBottom: 18 }}>
            <tbody><tr>
              <td>
                <div style={{ fontSize: 22, fontWeight: 900, color: '#1e3a8a', textTransform: 'uppercase', letterSpacing: 1 }}>{data.isOldDebt ? 'Old Debt Record' : 'Water Bill'}</div>
              </td>
              <td style={{ textAlign: 'right', fontSize: 13, color: '#888', lineHeight: 1.7 }}>
                <div>Ref: {data.readingId ?? 'N/A'}</div>
              </td>
            </tr></tbody>
          </table>

          {/* Info boxes */}
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ marginBottom: 20 }}>
            <tbody><tr>
              <td style={{ width: data.isOldDebt ? '100%' : '49%', verticalAlign: 'top', background: '#f4f6fb', borderRadius: 6, padding: '14px 16px' }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1e3a8a', marginBottom: 10 }}>Customer Details</div>
                <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                  <tr><td style={{ color: '#666', padding: '3px 0', fontSize: 14 }}>Name</td><td style={{ fontWeight: 600, textAlign: 'right', padding: '3px 0', fontSize: 14 }}>{data.customerName}</td></tr>
                  {data.meterNumber && <tr><td style={{ color: '#666', padding: '3px 0', fontSize: 14 }}>Meter No.</td><td style={{ fontWeight: 600, textAlign: 'right', padding: '3px 0', fontSize: 14 }}>{data.meterNumber}</td></tr>}
                  {data.location && <tr><td style={{ color: '#666', padding: '3px 0', fontSize: 14 }}>Location</td><td style={{ fontWeight: 600, textAlign: 'right', padding: '3px 0', fontSize: 14 }}>{data.location}</td></tr>}
                </tbody></table>
              </td>
              {!data.isOldDebt && (
                <>
                  <td style={{ width: '2%' }} />
                  <td style={{ width: '49%', verticalAlign: 'top', background: '#f4f6fb', borderRadius: 6, padding: '14px 16px' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1e3a8a', marginBottom: 10 }}>Bill Details</div>
                    <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                      <tr><td style={{ color: '#666', padding: '3px 0', fontSize: 14 }}>Billing Date</td><td style={{ fontWeight: 600, textAlign: 'right', padding: '3px 0', fontSize: 14 }}>{formatMonth(data.readingMonth)}</td></tr>
                      {data.recordedBy && <tr><td style={{ color: '#666', padding: '3px 0', fontSize: 14 }}>Recorded By</td><td style={{ fontWeight: 600, textAlign: 'right', padding: '3px 0', fontSize: 14 }}>{data.recordedBy}</td></tr>}
                    </tbody></table>
                  </td>
                </>
              )}
            </tr></tbody>
          </table>

          {data.isOldDebt ? (
            /* Old Debt total box */
            <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse', marginBottom: 20 }}>
              <tbody><tr>
                <td style={{ background: '#b91c1c', padding: '16px 20px', verticalAlign: 'middle', borderRadius: '6px 0 0 6px' }}>
                  <div style={{ color: '#fff', fontSize: 16 }}>Old Debt Amount</div>
                  <div style={{ color: '#fecaca', fontSize: 12, marginTop: 4 }}>From previous manual records</div>
                </td>
                <td style={{ background: '#b91c1c', padding: '16px 20px', textAlign: 'right', verticalAlign: 'middle', whiteSpace: 'nowrap', borderRadius: '0 6px 6px 0' }}>
                  <span style={{ color: '#fff', fontSize: 32, fontWeight: 900 }}>GHC {data.amountDue.toFixed(2)}</span>
                </td>
              </tr></tbody>
            </table>
          ) : (
            <>
              {/* Readings table */}
              <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse', marginBottom: 16 }}>
                <thead>
                  <tr>
                    {['Previous Reading', 'Current Reading', 'Units Consumed', 'Rate / Unit', 'Meter Fee'].map(h => (
                      <th key={h} style={{ background: '#1e3a8a', color: '#fff', padding: '10px 12px', textAlign: 'center', fontSize: 13, fontWeight: 600, letterSpacing: '0.03em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: 12, textAlign: 'center', fontSize: 15, borderBottom: '1px solid #e8eaf0' }}>{String(Math.round(data.previousReading)).padStart(4, '0')}</td>
                    <td style={{ padding: 12, textAlign: 'center', fontSize: 15, borderBottom: '1px solid #e8eaf0' }}>{String(Math.round(data.currentReading)).padStart(4, '0')}</td>
                    <td style={{ padding: 12, textAlign: 'center', fontSize: 15, fontWeight: 700, color: '#1e3a8a', borderBottom: '1px solid #e8eaf0' }}>{Math.round(data.unitsConsumed)}</td>
                    <td style={{ padding: 12, textAlign: 'center', fontSize: 15, borderBottom: '1px solid #e8eaf0' }}>GHC {RATE}.00</td>
                    <td style={{ padding: 12, textAlign: 'center', fontSize: 15, borderBottom: '1px solid #e8eaf0' }}>GHC {METER_FEE}.00</td>
                  </tr>
                </tbody>
              </table>

              {/* Total box */}
              <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse', marginBottom: 20 }}>
                <tbody><tr>
                  <td style={{ background: '#1e3a8a', padding: '16px 20px', verticalAlign: 'middle', borderRadius: '6px 0 0 6px' }}>
                    <div style={{ color: '#fff', fontSize: 16 }}>Total Amount Due</div>
                    <div style={{ color: '#cdd5f0', fontSize: 12, marginTop: 4 }}>({Math.round(data.unitsConsumed)} units × GHC {RATE}) + GHC {METER_FEE} meter fee</div>
                  </td>
                  <td style={{ background: '#1e3a8a', padding: '16px 20px', textAlign: 'right', verticalAlign: 'middle', whiteSpace: 'nowrap', borderRadius: '0 6px 6px 0' }}>
                    <span style={{ color: '#fff', fontSize: 32, fontWeight: 900 }}>GHC {data.amountDue.toFixed(2)}</span>
                  </td>
                </tr></tbody>
              </table>
            </>
          )}

          {/* Reconnection Fee */}
          {!data.isOldDebt && (data.reconnectionFee ?? 0) > 0 && (
            <div style={{ border: '1.5px solid #b91c1c', borderRadius: 6, overflow: 'hidden', marginBottom: 20 }}>
              <div style={{ background: '#fef2f2', padding: '14px 18px' }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: '#b91c1c', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                  ⚠ Reconnection Fee Required
                </div>
                <p style={{ fontSize: 14, color: '#333', padding: '4px 0', marginBottom: 8 }}>
                  Your water supply has been disconnected due to unpaid bills. A reconnection fee is required in addition to settling all outstanding bills.
                </p>
                <div style={{ borderTop: '1px solid #fecaca', paddingTop: 8 }}>
                  <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                    <tr>
                      <td style={{ fontSize: 15, fontWeight: 700, color: '#b91c1c', padding: '5px 0' }}>Reconnection Fee</td>
                      <td style={{ fontSize: 22, fontWeight: 900, color: '#b91c1c', textAlign: 'right', padding: '5px 0' }}>GHC {data.reconnectionFee!.toFixed(2)}</td>
                    </tr>
                  </tbody></table>
                </div>
              </div>
            </div>
          )}

          {data.notes && (
            <div style={{ background: '#fafafa', border: '1px solid #e5e7eb', borderRadius: 6, padding: '10px 14px', fontSize: 13, color: '#555', marginBottom: 20 }}>
              <strong>Notes:</strong> {data.notes}
            </div>
          )}

          {/* Previous Balance (Arrears) Section */}
          {!data.isOldDebt && (data.previousBalance ?? 0) > 0 && (
            <div style={{ border: '1.5px solid #d97706', borderRadius: 6, overflow: 'hidden', marginBottom: 20 }}>
              <div style={{ background: '#fffbeb', padding: '14px 18px' }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: '#d97706', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                  Arrears / Previous Balance
                </div>
                <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                  <tr>
                    <td style={{ fontSize: 14, color: '#333', padding: '4px 0' }}>Unpaid balance from previous month(s)</td>
                    <td style={{ fontSize: 20, fontWeight: 900, color: '#d97706', textAlign: 'right', padding: '4px 0' }}>GHC {data.previousBalance!.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td colSpan={2} style={{ borderTop: '1px solid #fde68a', paddingTop: 8 }}>
                      <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                        <tr>
                          <td style={{ fontSize: 14, color: '#666', padding: '3px 0' }}>Current Month Bill</td>
                          <td style={{ fontSize: 14, fontWeight: 600, color: '#333', textAlign: 'right', padding: '3px 0' }}>GHC {data.amountDue.toFixed(2)}</td>
                        </tr>
                        <tr>
                          <td style={{ fontSize: 14, color: '#666', padding: '3px 0' }}>Previous Balance</td>
                          <td style={{ fontSize: 14, fontWeight: 600, color: '#d97706', textAlign: 'right', padding: '3px 0' }}>GHC {data.previousBalance!.toFixed(2)}</td>
                        </tr>
                        {(data.oldDebtTotal ?? 0) > 0 && (
                          <tr>
                            <td style={{ fontSize: 14, color: '#666', padding: '3px 0' }}>Old Debt</td>
                            <td style={{ fontSize: 14, fontWeight: 600, color: '#b91c1c', textAlign: 'right', padding: '3px 0' }}>GHC {data.oldDebtTotal!.toFixed(2)}</td>
                          </tr>
                        )}
                        {(data.reconnectionFee ?? 0) > 0 && (
                          <tr>
                            <td style={{ fontSize: 14, color: '#666', padding: '3px 0' }}>Reconnection Fee</td>
                            <td style={{ fontSize: 14, fontWeight: 600, color: '#b91c1c', textAlign: 'right', padding: '3px 0' }}>GHC {data.reconnectionFee!.toFixed(2)}</td>
                          </tr>
                        )}
                        <tr>
                          <td style={{ fontSize: 15, fontWeight: 700, color: '#111', padding: '5px 0', borderTop: '1px solid #fde68a' }}>Grand Total Owed</td>
                          <td style={{ fontSize: 17, fontWeight: 900, color: '#b91c1c', textAlign: 'right', padding: '5px 0', borderTop: '1px solid #fde68a' }}>GHC {(data.amountDue + data.previousBalance! + (data.oldDebtTotal ?? 0) + (data.reconnectionFee ?? 0)).toFixed(2)}</td>
                        </tr>
                      </tbody></table>
                    </td>
                  </tr>
                </tbody></table>
              </div>
            </div>
          )}

          {/* Old Debt Section (only if no previous balance shown) */}
          {!(data.previousBalance && data.previousBalance > 0) && (data.oldDebtTotal ?? 0) > 0 && (
            <div style={{ border: '1.5px solid #b91c1c', borderRadius: 6, overflow: 'hidden', marginBottom: 20 }}>
              <div style={{ background: '#fef2f2', padding: '14px 18px' }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: '#b91c1c', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                  Outstanding Old Debt
                </div>
                <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                  <tr>
                    <td style={{ fontSize: 14, color: '#333', padding: '4px 0' }}>Previous unpaid balance from manual records</td>
                    <td style={{ fontSize: 20, fontWeight: 900, color: '#b91c1c', textAlign: 'right', padding: '4px 0' }}>GHC {data.oldDebtTotal!.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td colSpan={2} style={{ borderTop: '1px solid #fecaca', paddingTop: 8 }}>
                      <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                        <tr>
                          <td style={{ fontSize: 14, color: '#666', padding: '3px 0' }}>Current Bill</td>
                          <td style={{ fontSize: 14, fontWeight: 600, color: '#333', textAlign: 'right', padding: '3px 0' }}>GHC {data.amountDue.toFixed(2)}</td>
                        </tr>
                        <tr>
                          <td style={{ fontSize: 14, color: '#666', padding: '3px 0' }}>Old Debt</td>
                          <td style={{ fontSize: 14, fontWeight: 600, color: '#b91c1c', textAlign: 'right', padding: '3px 0' }}>GHC {data.oldDebtTotal!.toFixed(2)}</td>
                        </tr>
                        {(data.reconnectionFee ?? 0) > 0 && (
                          <tr>
                            <td style={{ fontSize: 14, color: '#666', padding: '3px 0' }}>Reconnection Fee</td>
                            <td style={{ fontSize: 14, fontWeight: 600, color: '#b91c1c', textAlign: 'right', padding: '3px 0' }}>GHC {data.reconnectionFee!.toFixed(2)}</td>
                          </tr>
                        )}
                        <tr>
                          <td style={{ fontSize: 15, fontWeight: 700, color: '#111', padding: '5px 0', borderTop: '1px solid #fecaca' }}>Grand Total</td>
                          <td style={{ fontSize: 17, fontWeight: 900, color: '#b91c1c', textAlign: 'right', padding: '5px 0', borderTop: '1px solid #fecaca' }}>GHC {(data.amountDue + data.oldDebtTotal! + (data.reconnectionFee ?? 0)).toFixed(2)}</td>
                        </tr>
                      </tbody></table>
                    </td>
                  </tr>
                </tbody></table>
              </div>
            </div>
          )}

          {/* Important Notices */}
          <div style={{ border: '1.5px solid #b45309', borderRadius: 6, overflow: 'hidden', marginBottom: 18 }}>
            <div style={{ background: '#fffbeb', padding: '14px 18px' }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#1e3a8a', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid #d97706' }}>
                ⚠ Important Notices
              </div>
              <table width="100%" cellPadding={0} cellSpacing={0}><tbody>
                {[
                  { label: 'Payment Due:', labelColor: '#1e3a8a', text: <>This bill must be paid within <b>thirty (30) days</b> from the date of issue.</> },
                  { label: 'Late Payment:', labelColor: '#b91c1c', text: <>Failure to pay within the 30-day period may result in <b>temporary disconnection</b> of water supply.</> },
                  { label: 'Reconnection Fee:', labelColor: '#b91c1c', text: <>A reconnection charge of <b>GH₵ 50.00</b> applies after disconnection, in addition to settlement of all outstanding bills.</> },
                  { label: 'Payment Point:', labelColor: '#1e3a8a', text: <>Pay at the <b>Tsrukpe-Tota Post Office Square</b>.</> },
                ].map((item, i) => (
                  <tr key={i}>
                    <td style={{ padding: '4px 0', fontSize: 13, color: '#333', verticalAlign: 'top', width: 20, fontWeight: 700 }}>{i + 1}.</td>
                    <td style={{ padding: '4px 0', fontSize: 13, color: '#333', lineHeight: 1.6 }}>
                      <b style={{ color: item.labelColor }}>{item.label}</b> {item.text}
                    </td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          </div>

          {/* Footer */}
          <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12, textAlign: 'center', fontSize: 12, color: '#aaa', lineHeight: 1.7 }}>
            <p>Tsrukpe-Tota Water &amp; Sanitation (WATSAN)</p>
            <p>North Dayi District, Volta Region, Ghana</p>
            <p>Tel: +233 591 189 163 &nbsp;|&nbsp; Email: watsancommitteetsrukpetota@gmail.com</p>
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}
