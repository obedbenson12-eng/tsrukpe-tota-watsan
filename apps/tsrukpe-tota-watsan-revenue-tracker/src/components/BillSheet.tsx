import { useRef } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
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
  generatedAt: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  data: BillSheetData | null;
}

function formatMonth(d?: string) {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  return isNaN(date.getTime()) ? d : date.toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
}

export default function BillSheet({ open, onClose, data }: Props) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!data) return null;

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const win = window.open('', '_blank', 'width=700,height=900');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Water Bill – ${data.customerName}</title>
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body { font-family: Arial, sans-serif; background: #fff; color: #111; padding: 32px; }
            .header { display: flex; align-items: center; gap: 16px; border-bottom: 3px solid #1e3a8a; padding-bottom: 16px; margin-bottom: 20px; }
            .logo { width: 80px; height: 80px; object-fit: contain; }
            .org-name { flex: 1; }
            .org-name h1 { font-size: 18px; font-weight: 800; color: #1e3a8a; }
            .org-name p { font-size: 12px; color: #555; margin-top: 2px; }
            .bill-title { text-align: right; }
            .bill-title h2 { font-size: 22px; font-weight: 900; color: #1e3a8a; text-transform: uppercase; }
            .bill-title .ref { font-size: 11px; color: #888; margin-top: 2px; }
            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
            .info-box { background: #f5f7fb; border-radius: 8px; padding: 14px; }
            .info-box h3 { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #1e3a8a; margin-bottom: 8px; }
            .info-row { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; }
            .info-row .label { color: #555; }
            .info-row .value { font-weight: 600; color: #111; }
            .readings-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
            .readings-table th { background: #1e3a8a; color: #fff; padding: 8px 12px; text-align: center; font-size: 11px; }
            .readings-table td { padding: 8px 12px; text-align: center; border-bottom: 1px solid #e5e7eb; }
            .readings-table tr:last-child td { border: none; }
            .total-box { background: #1e3a8a; color: #fff; border-radius: 8px; padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
            .total-box .label { font-size: 13px; opacity: 0.85; }
            .total-box .amount { font-size: 26px; font-weight: 900; }
            .breakdown { font-size: 11px; color: #888; text-align: right; margin-bottom: 20px; }
            .status-badge { display: inline-block; background: #fef3c7; color: #92400e; border-radius: 20px; padding: 3px 12px; font-size: 11px; font-weight: 700; border: 1px solid #fde68a; }
            .notes { background: #fafafa; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 14px; font-size: 12px; color: #555; margin-bottom: 20px; }
            .footer { border-top: 1px solid #e5e7eb; padding-top: 12px; text-align: center; font-size: 10px; color: #999; }
            .watermark { color: #1e3a8a; opacity: 0.07; font-size: 72px; font-weight: 900; position: fixed; top: 40%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg); pointer-events: none; z-index: 0; }
          </style>
        </head>
        <body>
          <div class="watermark">WATSAN</div>
          <div class="header">
            <img src="${LOGO_URL}" class="logo" alt="Logo" />
            <div class="org-name">
              <h1>Tsrukpe-Tota WATSAN</h1>
              <p>Water &amp; Sanitation — Revenue Collection</p>
              <p>Community Water &amp; Sanitation Agency</p>
            </div>
            <div class="bill-title">
              <h2>Water Bill</h2>
              <p class="ref">Ref: ${data.readingId ?? 'N/A'}</p>
              <p class="ref">Generated: ${data.generatedAt}</p>
            </div>
          </div>

          <div class="info-grid">
            <div class="info-box">
              <h3>Customer Details</h3>
              <div class="info-row"><span class="label">Name</span><span class="value">${data.customerName}</span></div>
              ${data.meterNumber ? `<div class="info-row"><span class="label">Meter No.</span><span class="value">${data.meterNumber}</span></div>` : ''}
              ${data.location ? `<div class="info-row"><span class="label">Location</span><span class="value">${data.location}</span></div>` : ''}
            </div>
            <div class="info-box">
              <h3>Bill Details</h3>
              <div class="info-row"><span class="label">Billing Month</span><span class="value">${formatMonth(data.readingMonth)}</span></div>
              <div class="info-row"><span class="label">Status</span><span class="value"><span class="status-badge">UNPAID</span></span></div>
              ${data.recordedBy ? `<div class="info-row"><span class="label">Recorded By</span><span class="value">${data.recordedBy}</span></div>` : ''}
            </div>
          </div>

          <table class="readings-table">
            <thead>
              <tr>
                <th>Previous Reading</th>
                <th>Current Reading</th>
                <th>Units Consumed</th>
                <th>Rate / Unit</th>
                <th>Meter Fee</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${data.previousReading.toFixed(2)}</td>
                <td>${data.currentReading.toFixed(2)}</td>
                <td><strong>${data.unitsConsumed.toFixed(2)}</strong></td>
                <td>GHC ${RATE}.00</td>
                <td>GHC ${METER_FEE}.00</td>
              </tr>
            </tbody>
          </table>

          <div class="total-box">
            <div>
              <div class="label">Total Amount Due</div>
              <div style="font-size:11px; opacity:0.7; margin-top:2px;">(${data.unitsConsumed.toFixed(2)} units × GHC ${RATE}) + GHC ${METER_FEE} meter fee</div>
            </div>
            <div class="amount">GHC ${data.amountDue.toFixed(2)}</div>
          </div>

          ${data.notes ? `<div class="notes"><strong>Notes:</strong> ${data.notes}</div>` : ''}

          <div class="footer">
            <p>Please pay at the WATSAN office or through the designated collection point.</p>
            <p style="margin-top:4px;">Tsrukpe-Tota Water &amp; Sanitation (WATSAN) · Community Water &amp; Sanitation Agency</p>
          </div>
        </body>
      </html>
    `);
    win.document.close();
    setTimeout(() => win.print(), 400);
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto p-0" aria-describedby={undefined}>
        {/* Action bar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-muted/50 rounded-t-lg">
          <div>
            <h2 className="font-bold text-foreground">Bill Sheet Generated</h2>
            <p className="text-xs text-muted-foreground">Preview below — print or download as needed</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handlePrint} className="flex items-center gap-1.5">
              <Printer size={14} /> Print
            </Button>
            <Button size="sm" onClick={handlePrint} className="flex items-center gap-1.5 bg-primary text-primary-foreground">
              <Download size={14} /> Download PDF
            </Button>
            <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground ml-1">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Bill preview */}
        <div ref={printRef} className="p-6 bg-white text-gray-900 font-sans">
          {/* Header */}
          <div className="flex items-center gap-4 pb-4 mb-5 border-b-2 border-blue-900">
            <img src={LOGO_URL} alt="Logo" className="w-20 h-20 object-contain" />
            <div className="flex-1">
              <h1 className="text-lg font-extrabold text-blue-900">Tsrukpe-Tota WATSAN</h1>
              <p className="text-xs text-gray-500">Water &amp; Sanitation — Revenue Collection</p>
              <p className="text-xs text-gray-500">Community Water &amp; Sanitation Agency</p>
            </div>
            <div className="text-right">
              <h2 className="text-2xl font-black text-blue-900 uppercase">Water Bill</h2>
              <p className="text-xs text-gray-400 mt-1">Ref: {data.readingId ?? 'N/A'}</p>
              <p className="text-xs text-gray-400">Generated: {data.generatedAt}</p>
            </div>
          </div>

          {/* Info grid */}
          <div className="grid grid-cols-2 gap-4 mb-5">
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-blue-900 mb-3">Customer Details</h3>
              <InfoRow label="Name" value={data.customerName} />
              {data.meterNumber && <InfoRow label="Meter No." value={data.meterNumber} />}
              {data.location && <InfoRow label="Location" value={data.location} />}
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-blue-900 mb-3">Bill Details</h3>
              <InfoRow label="Billing Month" value={formatMonth(data.readingMonth)} />
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-gray-500">Status</span>
                <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2 py-0.5 rounded-full border border-amber-200">UNPAID</span>
              </div>
              {data.recordedBy && <InfoRow label="Recorded By" value={data.recordedBy} />}
            </div>
          </div>

          {/* Readings table */}
          <table className="w-full text-sm mb-4 border-collapse">
            <thead>
              <tr className="bg-blue-900 text-white">
                {['Prev Reading', 'Curr Reading', 'Units Consumed', 'Rate / Unit', 'Meter Fee'].map(h => (
                  <th key={h} className="py-2 px-3 text-center text-xs font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-200 text-center">
                <td className="py-3 px-3">{data.previousReading.toFixed(2)}</td>
                <td className="py-3 px-3">{data.currentReading.toFixed(2)}</td>
                <td className="py-3 px-3 font-bold text-blue-900">{data.unitsConsumed.toFixed(2)}</td>
                <td className="py-3 px-3">GHC {RATE}.00</td>
                <td className="py-3 px-3">GHC {METER_FEE}.00</td>
              </tr>
            </tbody>
          </table>

          {/* Total */}
          <div className="bg-blue-900 text-white rounded-lg px-5 py-4 flex justify-between items-center mb-4">
            <div>
              <p className="text-sm opacity-80">Total Amount Due</p>
              <p className="text-xs opacity-60 mt-0.5">({data.unitsConsumed.toFixed(2)} units × GHC {RATE}) + GHC {METER_FEE} meter fee</p>
            </div>
            <p className="text-3xl font-black">GHC {data.amountDue.toFixed(2)}</p>
          </div>

          {data.notes && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-xs text-gray-600 mb-4">
              <strong>Notes:</strong> {data.notes}
            </div>
          )}

          {/* Footer */}
          <div className="border-t border-gray-200 pt-3 text-center text-xs text-gray-400">
            <p>Please pay at the WATSAN office or through the designated collection point.</p>
            <p className="mt-1">Tsrukpe-Tota Water &amp; Sanitation (WATSAN) · Community Water &amp; Sanitation Agency</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-xs mb-1.5">
      <span className="text-gray-500">{label}</span>
      <span className="font-semibold text-gray-900">{value}</span>
    </div>
  );
}
