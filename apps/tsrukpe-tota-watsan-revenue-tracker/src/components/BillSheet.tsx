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
  return `<html>
    <head>
      <title>Water Bill – ${data.customerName}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Arial, sans-serif; background: #fff; color: #111; padding: 32px; max-width: 720px; margin: 0 auto; }
        .header { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #1e3a8a; padding-bottom: 14px; margin-bottom: 18px; }
        .logo { width: 72px; height: 72px; object-fit: contain; }
        .org-name { flex: 1; }
        .org-name h1 { font-size: 16px; font-weight: 800; color: #1e3a8a; }
        .org-name p { font-size: 11px; color: #666; margin-top: 2px; }
        .bill-title { text-align: right; }
        .bill-title h2 { font-size: 20px; font-weight: 900; color: #1e3a8a; text-transform: uppercase; letter-spacing: 1px; }
        .bill-title .ref { font-size: 10px; color: #888; margin-top: 2px; }
        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
        .info-box { background: #f4f6fb; border-radius: 6px; padding: 12px 14px; }
        .info-box h3 { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #1e3a8a; margin-bottom: 8px; }
        .info-row { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 5px; }
        .info-row .lbl { color: #666; }
        .info-row .val { font-weight: 600; color: #111; text-align: right; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        thead tr { background: #1e3a8a; }
        thead th { color: #fff; padding: 8px 10px; text-align: center; font-size: 10px; font-weight: 600; letter-spacing: 0.03em; }
        tbody td { padding: 10px; text-align: center; font-size: 12px; border-bottom: 1px solid #e8eaf0; }
        tbody td.bold { font-weight: 700; color: #1e3a8a; }
        .total-box { background: #1e3a8a; color: #fff; border-radius: 6px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
        .total-box .lbl { font-size: 12px; opacity: 0.85; }
        .total-box .sub { font-size: 9px; opacity: 0.6; margin-top: 3px; }
        .total-box .amount { font-size: 26px; font-weight: 900; }
        .notes { background: #fafafa; border: 1px solid #e5e7eb; border-radius: 6px; padding: 9px 13px; font-size: 11px; color: #555; margin-bottom: 18px; }
        .footer { border-top: 1px solid #e5e7eb; padding-top: 10px; text-align: center; font-size: 9.5px; color: #aaa; }
        .watermark { color: #1e3a8a; opacity: 0.04; font-size: 90px; font-weight: 900; position: fixed; top: 45%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg); pointer-events: none; z-index: 0; white-space: nowrap; }
        @media print { body { padding: 20px; } }
      </style>
    </head>
    <body>
      <div class="watermark">WATSAN</div>
      <div class="header">
        <img src="${logoSrc}" class="logo" alt="Logo" />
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
          <div class="info-row"><span class="lbl">Name</span><span class="val">${data.customerName}</span></div>
          ${data.meterNumber ? `<div class="info-row"><span class="lbl">Meter No.</span><span class="val">${data.meterNumber}</span></div>` : ''}
          ${data.location ? `<div class="info-row"><span class="lbl">Location</span><span class="val">${data.location}</span></div>` : ''}
        </div>
        <div class="info-box">
          <h3>Bill Details</h3>
          <div class="info-row"><span class="lbl">Billing Month</span><span class="val">${formatMonth(data.readingMonth)}</span></div>
          ${data.recordedBy ? `<div class="info-row"><span class="lbl">Recorded By</span><span class="val">${data.recordedBy}</span></div>` : ''}
        </div>
      </div>
      <table>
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
            <td class="bold">${data.unitsConsumed.toFixed(2)}</td>
            <td>GHC ${RATE}.00</td>
            <td>GHC ${METER_FEE}.00</td>
          </tr>
        </tbody>
      </table>
      <div class="total-box">
        <div>
          <div class="lbl">Total Amount Due</div>
          <div class="sub">(${data.unitsConsumed.toFixed(2)} units × GHC ${RATE}) + GHC ${METER_FEE} meter fee</div>
        </div>
        <div class="amount">GHC ${data.amountDue.toFixed(2)}</div>
      </div>
      ${data.notes ? `<div class="notes"><strong>Notes:</strong> ${data.notes}</div>` : ''}
      <div class="footer">
        <p>Please pay at the WATSAN office or through the designated collection point.</p>
        <p style="margin-top:3px;">Tsrukpe-Tota Water &amp; Sanitation (WATSAN) · Community Water &amp; Sanitation Agency</p>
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
            <h2 className="font-bold text-foreground text-sm">Bill Sheet Generated</h2>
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

        {/* ── Bill preview — mirrors the print layout exactly ── */}
        <div ref={printRef} style={{ fontFamily: 'Arial, sans-serif', background: '#fff', color: '#111', padding: '28px 28px 24px' }}>

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, borderBottom: '3px solid #1e3a8a', paddingBottom: 14, marginBottom: 18 }}>
            <img src={LOGO_URL} alt="WATSAN Logo" style={{ width: 72, height: 72, objectFit: 'contain', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#1e3a8a' }}>Tsrukpe-Tota WATSAN</div>
              <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>Water &amp; Sanitation — Revenue Collection</div>
              <div style={{ fontSize: 11, color: '#666', marginTop: 1 }}>Community Water &amp; Sanitation Agency</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#1e3a8a', textTransform: 'uppercase', letterSpacing: 1 }}>Water Bill</div>
              <div style={{ fontSize: 10, color: '#888', marginTop: 2 }}>Ref: {data.readingId ?? 'N/A'}</div>
              <div style={{ fontSize: 10, color: '#888', marginTop: 1 }}>Generated: {data.generatedAt}</div>
            </div>
          </div>

          {/* Info grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
            <InfoBox title="Customer Details">
              <InfoRow label="Name" value={data.customerName} />
              {data.meterNumber && <InfoRow label="Meter No." value={data.meterNumber} />}
              {data.location && <InfoRow label="Location" value={data.location} />}
            </InfoBox>
            <InfoBox title="Bill Details">
              <InfoRow label="Billing Month" value={formatMonth(data.readingMonth)} />
              {data.recordedBy && <InfoRow label="Recorded By" value={data.recordedBy} />}
            </InfoBox>
          </div>

          {/* Readings table */}
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
            <thead>
              <tr style={{ background: '#1e3a8a' }}>
                {['Previous Reading', 'Current Reading', 'Units Consumed', 'Rate / Unit', 'Meter Fee'].map(h => (
                  <th key={h} style={{ color: '#fff', padding: '8px 10px', textAlign: 'center', fontSize: 10, fontWeight: 600, letterSpacing: '0.03em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #e8eaf0' }}>
                <td style={{ padding: '10px', textAlign: 'center', fontSize: 12 }}>{data.previousReading.toFixed(2)}</td>
                <td style={{ padding: '10px', textAlign: 'center', fontSize: 12 }}>{data.currentReading.toFixed(2)}</td>
                <td style={{ padding: '10px', textAlign: 'center', fontSize: 12, fontWeight: 700, color: '#1e3a8a' }}>{data.unitsConsumed.toFixed(2)}</td>
                <td style={{ padding: '10px', textAlign: 'center', fontSize: 12 }}>GHC {RATE}.00</td>
                <td style={{ padding: '10px', textAlign: 'center', fontSize: 12 }}>GHC {METER_FEE}.00</td>
              </tr>
            </tbody>
          </table>

          {/* Total box */}
          <div style={{ background: '#1e3a8a', color: '#fff', borderRadius: 6, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>Total Amount Due</div>
              <div style={{ fontSize: 9, opacity: 0.6, marginTop: 3 }}>({data.unitsConsumed.toFixed(2)} units × GHC {RATE}) + GHC {METER_FEE} meter fee</div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 900 }}>GHC {data.amountDue.toFixed(2)}</div>
          </div>

          {data.notes && (
            <div style={{ background: '#fafafa', border: '1px solid #e5e7eb', borderRadius: 6, padding: '9px 13px', fontSize: 11, color: '#555', marginBottom: 18 }}>
              <strong>Notes:</strong> {data.notes}
            </div>
          )}

          {/* Footer */}
          <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 10, textAlign: 'center', fontSize: 9.5, color: '#aaa' }}>
            <p>Please pay at the WATSAN office or through the designated collection point.</p>
            <p style={{ marginTop: 3 }}>Tsrukpe-Tota Water &amp; Sanitation (WATSAN) · Community Water &amp; Sanitation Agency</p>
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}

function InfoBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: '#f4f6fb', borderRadius: 6, padding: '12px 14px' }}>
      <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.08em', color: '#1e3a8a', marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 5 }}>
      <span style={{ color: '#666' }}>{label}</span>
      <span style={{ fontWeight: 600, color: '#111', textAlign: 'right' }}>{value}</span>
    </div>
  );
}
